import { createHash, randomBytes } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BundleCatalog, SavedSystemState } from '../src/types/bundle.ts';
import { validateBundleCatalog } from '../src/utils/catalogValidation.ts';
import {
  calculateBundleTotals,
  getCheckoutValidationError,
  getReviewLinesByCategory,
  BundleStateValidationError,
  sanitizeSystemState,
} from '../src/utils/bundlePricing.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, '..');

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

const SYSTEM_ID_RE = /^wyze-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_BODY_BYTES = 128 * 1024;

interface StoredSystemRecord {
  id: string;
  state: SavedSystemState;
  savedAt: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export interface ServerOptions {
  catalogPath?: string;
  storePath?: string;
  distDir?: string;
}

function sendJson(
  res: ServerResponse,
  statusCode: number,
  payload: unknown,
  extraHeaders: Record<string, string> = {},
): void {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
    ...extraHeaders,
  });
  res.end(body);
}

async function readJsonBody<T>(req: IncomingMessage): Promise<T> {
  return new Promise((resolveBody, rejectBody) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let oversized = false;

    req.on('data', (chunk: Buffer) => {
      if (oversized) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        oversized = true;
        chunks.length = 0;
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (oversized) {
        rejectBody(new Error('PAYLOAD_TOO_LARGE'));
        return;
      }
      try {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        if (!raw) {
          resolveBody({} as T);
          return;
        }
        const parsed: unknown = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          rejectBody(new Error('INVALID_BODY'));
          return;
        }
        resolveBody(parsed as T);
      } catch {
        rejectBody(new Error('INVALID_JSON'));
      }
    });

    req.on('error', (err) => rejectBody(err));
  });
}

function withSavedTimestamp(
  catalog: BundleCatalog,
  candidate: unknown,
): SavedSystemState {
  return {
    ...sanitizeSystemState(catalog, candidate, { strict: true }),
    savedAt: new Date().toISOString(),
  };
}

function readSystemsStore(
  storePath: string,
  catalog: BundleCatalog,
): Record<string, StoredSystemRecord> {
  if (!existsSync(storePath)) return {};
  try {
    const raw = readFileSync(storePath, 'utf8');
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      throw new Error('Invalid store shape.');
    }
    const records = Object.create(null) as Record<string, StoredSystemRecord>;
    for (const [id, value] of Object.entries(parsed)) {
      if (
        !SYSTEM_ID_RE.test(id) ||
        !isRecord(value) ||
        value.id !== id ||
        typeof value.savedAt !== 'string' ||
        !isRecord(value.state)
      ) {
        throw new Error(`Invalid saved system record: ${id}.`);
      }
      Object.defineProperty(records, id, {
        configurable: true,
        enumerable: true,
        writable: true,
        value: {
          id,
          savedAt: value.savedAt,
          state: sanitizeSystemState(catalog, value.state),
        },
      });
    }
    return records;
  } catch (error) {
    throw new Error('Saved system store is unreadable; refusing to overwrite it.', {
      cause: error,
    });
  }
}

function writeSystemsStore(
  storePath: string,
  records: Record<string, StoredSystemRecord>,
): void {
  mkdirSync(dirname(storePath), { recursive: true });
  const tempPath = `${storePath}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
  try {
    writeFileSync(tempPath, JSON.stringify(records, null, 2), {
      encoding: 'utf8',
      flag: 'wx',
    });
    renameSync(tempPath, storePath);
  } catch (error) {
    try {
      unlinkSync(tempPath);
    } catch {
      // No temporary file was created, or it was already moved.
    }
    throw error;
  }
}

function serveStatic(distDir: string, pathname: string, res: ServerResponse): boolean {
  if (!existsSync(distDir)) return false;

  const cleanPath = pathname === '/' ? '/index.html' : pathname;
  const resolved = resolve(distDir, `.${cleanPath}`);
  const relativePath = relative(resolve(distDir), resolved);
  if (
    relativePath === '..' ||
    relativePath.startsWith(`..${sep}`) ||
    isAbsolute(relativePath)
  ) {
    return false;
  }

  const targetFile = existsSync(resolved) ? resolved : join(distDir, 'index.html');
  if (!existsSync(targetFile)) return false;

  const ext = extname(targetFile).toLowerCase();
  const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
  const data = readFileSync(targetFile);

  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
  });
  res.end(data);
  return true;
}

export function createAppServer(options: ServerOptions = {}): Server {
  const catalogPath =
    options.catalogPath ?? join(ROOT_DIR, 'src', 'data', 'bundleData.json');
  const storePath =
    options.storePath ?? join(ROOT_DIR, 'server', 'data', 'saved-systems.json');
  const distDir = options.distDir ?? join(ROOT_DIR, 'dist');

  const rawCatalog = readFileSync(catalogPath, 'utf8');
  const catalog = JSON.parse(rawCatalog) as BundleCatalog;
  validateBundleCatalog(catalog);
  const catalogEtag = `"${createHash('sha1').update(rawCatalog).digest('hex').slice(0, 16)}"`;

  return createServer(async (req, res) => {
    const method = req.method ?? 'GET';
    const url = new URL(req.url ?? '/', 'http://localhost');
    const pathname = url.pathname;

    try {
      if (method === 'GET' && pathname === '/api/health') {
        sendJson(res, 200, {
          ok: true,
          service: 'wyze-bundle-api',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (method === 'GET' && pathname === '/api/bundle') {
        if (req.headers['if-none-match'] === catalogEtag) {
          res.writeHead(304);
          res.end();
          return;
        }
        sendJson(res, 200, catalog, { ETag: catalogEtag });
        return;
      }

      if (method === 'POST' && pathname === '/api/bundle/quote') {
        const body = await readJsonBody<unknown>(req);
        const sanitized = withSavedTimestamp(catalog, body);
        const selectedPlan =
          catalog.plans.find((p) => p.id === sanitized.selectedPlanId) ??
          catalog.plans[0];
        const groupedLines = getReviewLinesByCategory(catalog, sanitized.quantities);
        const totals = calculateBundleTotals(
          catalog,
          sanitized.quantities,
          selectedPlan,
        );
        const validationError = getCheckoutValidationError(
          catalog,
          sanitized.quantities,
          selectedPlan,
        );

        sendJson(res, 200, {
          valid: validationError === null,
          error: validationError ?? undefined,
          groupedLines,
          selectedPlan,
          totals,
        });
        return;
      }

      const systemMatch = pathname.match(/^\/api\/systems\/([^/]+)$/);
      if (systemMatch) {
        const id = decodeURIComponent(systemMatch[1]);
        if (!SYSTEM_ID_RE.test(id)) {
          sendJson(res, 400, { error: 'Invalid system id format.' });
          return;
        }

        if (method === 'GET') {
          const store = readSystemsStore(storePath, catalog);
          if (!Object.hasOwn(store, id)) {
            sendJson(res, 404, { error: 'Saved system not found.' });
            return;
          }
          const record = store[id];
          sendJson(res, 200, record);
          return;
        }

        if (method === 'PUT') {
          const body = await readJsonBody<unknown>(req);
          const sanitized = withSavedTimestamp(catalog, body);
          const store = readSystemsStore(storePath, catalog);
          const record: StoredSystemRecord = {
            id,
            state: sanitized,
            savedAt: sanitized.savedAt ?? new Date().toISOString(),
          };
          Object.defineProperty(store, id, {
            configurable: true,
            enumerable: true,
            writable: true,
            value: record,
          });
          writeSystemsStore(storePath, store);
          sendJson(res, 200, record);
          return;
        }
      }

      if (method === 'POST' && pathname === '/api/checkout') {
        const body = await readJsonBody<unknown>(req);
        const sanitized = withSavedTimestamp(catalog, body);
        const selectedPlan =
          catalog.plans.find((p) => p.id === sanitized.selectedPlanId) ??
          catalog.plans[0];
        const groupedLines = getReviewLinesByCategory(catalog, sanitized.quantities);
        const lineItems = [
          ...groupedLines.cameras,
          ...groupedLines.sensors,
          ...groupedLines.accessories,
        ];

        const checkoutError = getCheckoutValidationError(
          catalog,
          sanitized.quantities,
          selectedPlan,
        );
        if (checkoutError) {
          sendJson(res, 400, {
            error: checkoutError,
          });
          return;
        }

        const totals = calculateBundleTotals(
          catalog,
          sanitized.quantities,
          selectedPlan,
        );
        const orderId = `WYZ-${randomBytes(8).toString('hex').toUpperCase()}`;

        sendJson(res, 201, {
          orderId,
          status: 'confirmed',
          createdAt: new Date().toISOString(),
          lineItems,
          selectedPlan,
          totals,
        });
        return;
      }

      if (pathname.startsWith('/api/')) {
        sendJson(res, 404, { error: 'API endpoint not found.' });
        return;
      }

      if (method === 'GET' && serveStatic(distDir, pathname, res)) {
        return;
      }

      sendJson(res, 404, { error: 'Not found.' });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'INTERNAL_ERROR';
      if (msg === 'INVALID_JSON') {
        sendJson(res, 400, { error: 'Request body must be valid JSON.' });
        return;
      }
      if (msg === 'INVALID_BODY') {
        sendJson(res, 400, { error: 'Request body must be a JSON object.' });
        return;
      }
      if (error instanceof BundleStateValidationError) {
        sendJson(res, 400, { error: msg });
        return;
      }
      if (msg === 'PAYLOAD_TOO_LARGE') {
        sendJson(res, 413, { error: 'Request payload too large.' });
        return;
      }
      sendJson(res, 500, { error: 'Internal server error.' });
    }
  });
}

const isMain =
  process.argv[1] &&
  resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const port = Number(process.env.PORT ?? 3001);
  const server = createAppServer();
  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `Port ${port} is already in use. Stop the existing process or run with a different PORT (e.g. PORT=3002).`,
      );
      process.exit(1);
    }
    throw err;
  });
  server.listen(port, () => {
    console.log(`Wyze Bundle API listening on http://localhost:${port}`);
  });
}
