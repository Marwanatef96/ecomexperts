import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BundleCatalog, SavedSystemState } from '../src/types/bundle.ts';
import {
  calculateBundleTotals,
  getReviewLinesByCategory,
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

const SYSTEM_ID_RE = /^[a-zA-Z0-9_-]{4,64}$/;
const MAX_BODY_BYTES = 128 * 1024;

interface StoredSystemRecord {
  id: string;
  state: SavedSystemState;
  savedAt: string;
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

    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        rejectBody(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        if (!raw) {
          resolveBody({} as T);
          return;
        }
        resolveBody(JSON.parse(raw) as T);
      } catch {
        rejectBody(new Error('INVALID_JSON'));
      }
    });

    req.on('error', (err) => rejectBody(err));
  });
}

function withSavedTimestamp(
  catalog: BundleCatalog,
  candidate: Partial<SavedSystemState>,
): SavedSystemState {
  return {
    ...sanitizeSystemState(catalog, candidate),
    savedAt: new Date().toISOString(),
  };
}

function readSystemsStore(storePath: string): Record<string, StoredSystemRecord> {
  if (!existsSync(storePath)) return {};
  try {
    const raw = readFileSync(storePath, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, StoredSystemRecord>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeSystemsStore(
  storePath: string,
  records: Record<string, StoredSystemRecord>,
): void {
  mkdirSync(dirname(storePath), { recursive: true });
  writeFileSync(storePath, JSON.stringify(records, null, 2), 'utf8');
}

function serveStatic(distDir: string, pathname: string, res: ServerResponse): boolean {
  if (!existsSync(distDir)) return false;

  const cleanPath = pathname === '/' ? '/index.html' : pathname;
  const resolved = resolve(distDir, `.${cleanPath}`);
  if (!resolved.startsWith(distDir)) {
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
  const catalogEtag = `"${createHash('sha1').update(rawCatalog).digest('hex').slice(0, 16)}"`;

  return createServer(async (req, res) => {
    const method = req.method ?? 'GET';
    const url = new URL(req.url ?? '/', 'http://localhost');
    const pathname = url.pathname;

    // Basic CORS for decoupled dev clients
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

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
        const body = await readJsonBody<Partial<SavedSystemState>>(req);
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

        sendJson(res, 200, {
          valid: true,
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
          const store = readSystemsStore(storePath);
          const record = store[id];
          if (!record) {
            sendJson(res, 404, { error: 'Saved system not found.' });
            return;
          }
          sendJson(res, 200, record);
          return;
        }

        if (method === 'PUT') {
          const body = await readJsonBody<Partial<SavedSystemState>>(req);
          const sanitized = withSavedTimestamp(catalog, body);
          const store = readSystemsStore(storePath);
          const record: StoredSystemRecord = {
            id,
            state: sanitized,
            savedAt: sanitized.savedAt ?? new Date().toISOString(),
          };
          store[id] = record;
          writeSystemsStore(storePath, store);
          sendJson(res, 200, record);
          return;
        }
      }

      if (method === 'POST' && pathname === '/api/checkout') {
        const body = await readJsonBody<Partial<SavedSystemState>>(req);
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

        if (lineItems.length === 0 && selectedPlan.price === 0) {
          sendJson(res, 400, {
            error: 'Select at least one camera, sensor, accessory, or plan before checkout.',
          });
          return;
        }

        const totals = calculateBundleTotals(
          catalog,
          sanitized.quantities,
          selectedPlan,
        );
        const orderId = `WYZ-${randomBytes(3).toString('hex').toUpperCase()}`;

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
