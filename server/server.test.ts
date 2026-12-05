import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createAppServer } from './index.ts';

describe('Wyze Bundle API', () => {
  let baseUrl = '';
  let tempDir = '';
  const server = (() => {
    tempDir = mkdtempSync(join(tmpdir(), 'wyze-api-test-'));
    return createAppServer({
      storePath: join(tempDir, 'saved-systems.json'),
    });
  })();

  before(async () => {
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('returns health status and bundle catalog', async () => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as { ok: boolean };
    assert.equal(health.ok, true);

    const bundleRes = await fetch(`${baseUrl}/api/bundle`);
    assert.equal(bundleRes.status, 200);
    const bundle = (await bundleRes.json()) as {
      steps: unknown[];
      products: unknown[];
      plans: unknown[];
    };
    assert.equal(bundle.steps.length, 4);
    assert.equal(bundle.products.length, 8);
    assert.equal(bundle.plans.length, 3);
  });

  it('persists and restores a saved system by id', async () => {
    const payload = {
      quantities: {
        'wyze-cam-v4:white': 2,
        'wyze-cam-v4:black': 1,
      },
      activeVariants: {
        'wyze-cam-v4': 'black',
      },
      selectedPlanId: 'cam-plus',
      openStepId: 'sensors',
    };

    const putRes = await fetch(`${baseUrl}/api/systems/test-bundle-123`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    assert.equal(putRes.status, 200);

    const getRes = await fetch(`${baseUrl}/api/systems/test-bundle-123`);
    assert.equal(getRes.status, 200);
    const saved = (await getRes.json()) as {
      id: string;
      state: {
        quantities: Record<string, number>;
        selectedPlanId: string;
        openStepId: string;
      };
    };
    assert.equal(saved.id, 'test-bundle-123');
    assert.equal(saved.state.quantities['wyze-cam-v4:white'], 2);
    assert.equal(saved.state.quantities['wyze-cam-v4:black'], 1);
    // Required locked hub is enforced server-side
    assert.equal(saved.state.quantities['wyze-sense-hub:default'], 1);
    assert.equal(saved.state.selectedPlanId, 'cam-plus');
    assert.equal(saved.state.openStepId, 'sensors');
  });

  it('verifies totals and returns an order confirmation on checkout', async () => {
    const checkoutRes = await fetch(`${baseUrl}/api/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quantities: {
          'wyze-cam-v4:white': 1,
          'wyze-cam-pan-v3:white': 2,
          'wyze-sense-motion-sensor:default': 2,
          'wyze-sense-hub:default': 1,
          'wyze-microsd-256gb:default': 2,
        },
        selectedPlanId: 'cam-unlimited',
      }),
    });

    assert.equal(checkoutRes.status, 201);
    const order = (await checkoutRes.json()) as {
      orderId: string;
      status: string;
      totals: { saleTotal: number; compareAtTotal: number; savingsTotal: number };
      lineItems: Array<{ product: { id: string }; lineTotal: number; lineCompareAtTotal: number | null }>;
    };
    assert.match(order.orderId, /^WYZ-[A-F0-9]{6}$/);
    assert.equal(order.status, 'confirmed');
    assert.equal(order.totals.saleTotal.toFixed(2), '187.89');
    assert.equal(order.totals.compareAtTotal.toFixed(2), '238.81');
    assert.equal(order.totals.savingsTotal.toFixed(2), '50.92');
    const panLine = order.lineItems.find((line) => line.product.id === 'wyze-cam-pan-v3');
    assert.equal(panLine?.lineTotal.toFixed(2), '47.98');
    assert.equal(panLine?.lineCompareAtTotal?.toFixed(2), '57.98');
  });
});
