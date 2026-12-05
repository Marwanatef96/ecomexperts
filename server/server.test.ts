import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createAppServer } from './index.ts';

const TEST_SYSTEM_ID = 'wyze-11111111-1111-4111-8111-111111111111';
const COLLAPSED_SYSTEM_ID = 'wyze-22222222-2222-4222-8222-222222222222';

describe('Wyze Bundle API', () => {
  let baseUrl = '';
  let tempDir = '';
  let storePath = '';
  const server = (() => {
    tempDir = mkdtempSync(join(tmpdir(), 'wyze-api-test-'));
    storePath = join(tempDir, 'saved-systems.json');
    return createAppServer({
      storePath,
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

    const putRes = await fetch(`${baseUrl}/api/systems/${TEST_SYSTEM_ID}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    assert.equal(putRes.status, 200);

    const getRes = await fetch(`${baseUrl}/api/systems/${TEST_SYSTEM_ID}`);
    assert.equal(getRes.status, 200);
    const saved = (await getRes.json()) as {
      id: string;
      state: {
        quantities: Record<string, number>;
        selectedPlanId: string;
        openStepId: string;
      };
    };
    assert.equal(saved.id, TEST_SYSTEM_ID);
    assert.equal(saved.state.quantities['wyze-cam-v4:white'], 2);
    assert.equal(saved.state.quantities['wyze-cam-v4:black'], 1);
    // Required locked hub is enforced server-side
    assert.equal(saved.state.quantities['wyze-sense-hub:default'], 1);
    assert.equal(saved.state.selectedPlanId, 'cam-plus');
    assert.equal(saved.state.openStepId, 'sensors');
  });

  it('persists an explicitly collapsed accordion', async () => {
    const putRes = await fetch(`${baseUrl}/api/systems/${COLLAPSED_SYSTEM_ID}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quantities: {},
        selectedPlanId: 'no-plan',
        openStepId: null,
      }),
    });
    assert.equal(putRes.status, 200);
    const savedRes = await fetch(`${baseUrl}/api/systems/${COLLAPSED_SYSTEM_ID}`);
    const saved = (await savedRes.json()) as { state: { openStepId: string | null } };
    assert.equal(saved.state.openStepId, null);
  });

  it('rejects predictable IDs that are not generated share tokens', async () => {
    for (const id of ['constructor', '__proto__']) {
      const putRes = await fetch(`${baseUrl}/api/systems/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantities: {}, selectedPlanId: 'no-plan' }),
      });
      assert.equal(putRes.status, 400);
    }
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
    assert.match(order.orderId, /^WYZ-[A-F0-9]{16}$/);
    assert.equal(order.status, 'confirmed');
    assert.equal(order.totals.saleTotal.toFixed(2), '209.87');
    assert.equal(order.totals.compareAtTotal.toFixed(2), '260.79');
    assert.equal(order.totals.savingsTotal.toFixed(2), '50.92');
    const panLine = order.lineItems.find((line) => line.product.id === 'wyze-cam-pan-v3');
    assert.equal(panLine?.lineTotal.toFixed(2), '69.96');
    assert.equal(panLine?.lineCompareAtTotal?.toFixed(2), '79.96');
  });

  it('rejects empty no-plan checkout rather than counting the required free hub', async () => {
    const response = await fetch(`${baseUrl}/api/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quantities: {}, selectedPlanId: 'no-plan' }),
    });
    assert.equal(response.status, 400);

    const quote = await fetch(`${baseUrl}/api/bundle/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quantities: {}, selectedPlanId: 'no-plan' }),
    });
    assert.equal(quote.status, 200);
    const quoteBody = (await quote.json()) as { valid: boolean };
    assert.equal(quoteBody.valid, false);
  });

  it('rejects invalid JSON shapes and unknown quantity keys', async () => {
    const nullBody = await fetch(`${baseUrl}/api/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: 'null',
    });
    assert.equal(nullBody.status, 400);

    const unknownKey = await fetch(`${baseUrl}/api/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quantities: { 'unknown-product:default': 1 },
        selectedPlanId: 'no-plan',
      }),
    });
    assert.equal(unknownKey.status, 400);

    const overLimit = await fetch(`${baseUrl}/api/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quantities: { 'wyze-sense-hub:default': 2 },
        selectedPlanId: 'no-plan',
      }),
    });
    assert.equal(overLimit.status, 400);

    const invalidPlan = await fetch(`${baseUrl}/api/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quantities: {}, selectedPlanId: 'fake-plan' }),
    });
    assert.equal(invalidPlan.status, 400);
  });

  it('refuses to overwrite an unreadable saved-system store', async () => {
    const corruptedData = '{not json';
    writeFileSync(storePath, corruptedData, 'utf8');
    const response = await fetch(`${baseUrl}/api/systems/wyze-33333333-3333-4333-8333-333333333333`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quantities: {}, selectedPlanId: 'no-plan' }),
    });
    assert.equal(response.status, 500);
    assert.equal(readFileSync(storePath, 'utf8'), corruptedData);
  });
});
