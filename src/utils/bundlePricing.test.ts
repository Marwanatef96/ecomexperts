import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import rawCatalog from '../data/bundleData.json' with { type: 'json' };
import type { BundleCatalog } from '../types/bundle.ts';
import {
  buildInitialState,
  calculateBundleTotals,
  getQtyKey,
  getReviewLinesByCategory,
  getStepSelectedCount,
} from './bundlePricing.ts';
import {
  clearSavedState,
  loadSavedState,
  saveSystemState,
  STORAGE_KEY,
} from './storage.ts';

const catalog = rawCatalog as BundleCatalog;

// Lightweight localStorage mock for Node test runner
const store = new Map<string, string>();
Object.defineProperty(globalThis, 'window', {
  value: {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => {
        store.clear();
      },
    },
  },
  configurable: true,
});

describe('bundlePricing', () => {
  beforeEach(() => {
    store.clear();
  });

  it('seeds initial state matching Figma defaults', () => {
    const state = buildInitialState(catalog);

    assert.equal(state.openStepId, 'cameras');
    assert.equal(state.selectedPlanId, 'cam-unlimited');
    assert.equal(state.quantities[getQtyKey('wyze-cam-v4', 'white')], 1);
    assert.equal(state.quantities[getQtyKey('wyze-cam-v4', 'black')], 0);
    assert.equal(state.quantities[getQtyKey('wyze-cam-pan-v3', 'white')], 2);
    assert.equal(state.quantities[getQtyKey('wyze-sense-motion-sensor')], 2);
    assert.equal(state.quantities[getQtyKey('wyze-sense-hub')], 1);
    assert.equal(state.quantities[getQtyKey('wyze-microsd-256gb')], 2);

    assert.equal(
      getStepSelectedCount('cameras', catalog, state.quantities, state.selectedPlanId),
      2,
    );
    assert.equal(
      getStepSelectedCount('sensors', catalog, state.quantities, state.selectedPlanId),
      2,
    );
    assert.equal(
      getStepSelectedCount('protection', catalog, state.quantities, state.selectedPlanId),
      1,
    );
    assert.equal(
      getStepSelectedCount('plan', catalog, state.quantities, state.selectedPlanId),
      1,
    );
  });

  it('tracks per-variant quantities independently and emits separate review lines', () => {
    const state = buildInitialState(catalog);
    // Add 2 Black Wyze Cam v4 while keeping 1 White Wyze Cam v4
    state.quantities[getQtyKey('wyze-cam-v4', 'black')] = 2;

    const grouped = getReviewLinesByCategory(catalog, state.quantities);
    const camV4Lines = grouped.cameras.filter(
      (line) => line.product.id === 'wyze-cam-v4',
    );

    assert.equal(camV4Lines.length, 2);
    assert.equal(camV4Lines[0].variantLabel, 'White');
    assert.equal(camV4Lines[0].quantity, 1);
    assert.equal(camV4Lines[1].variantLabel, 'Black');
    assert.equal(camV4Lines[1].quantity, 2);

    // Still 2 distinct camera products selected in Step 1
    assert.equal(
      getStepSelectedCount('cameras', catalog, state.quantities, state.selectedPlanId),
      2,
    );
  });

  it('recalculates totals and savings dynamically', () => {
    const state = buildInitialState(catalog);
    const plan = catalog.plans.find((p) => p.id === state.selectedPlanId)!;
    const totals = calculateBundleTotals(catalog, state.quantities, plan);

    // Initial: Cam v4 (27.98) + 2x Pan v3 (69.96) + 2x Motion (59.98) + Hub (0) + 2x SD (41.96) + Plan (9.99)
    assert.equal(totals.saleTotal.toFixed(2), '209.87');
    assert.equal(totals.compareAtTotal.toFixed(2), '260.79');
    assert.equal(totals.savingsTotal.toFixed(2), '50.92');
  });

  it('persists and restores configuration from localStorage', () => {
    const state = buildInitialState(catalog);
    state.quantities[getQtyKey('wyze-cam-v4', 'grey')] = 3;
    state.activeVariants['wyze-cam-v4'] = 'grey';
    state.selectedPlanId = 'cam-plus';
    state.openStepId = 'sensors';

    saveSystemState(state);
    assert.ok(store.has(STORAGE_KEY));

    const { state: restored, restoredFromStorage } = loadSavedState(catalog);
    assert.equal(restoredFromStorage, true);
    assert.equal(restored.quantities[getQtyKey('wyze-cam-v4', 'grey')], 3);
    assert.equal(restored.activeVariants['wyze-cam-v4'], 'grey');
    assert.equal(restored.selectedPlanId, 'cam-plus');
    assert.equal(restored.openStepId, 'sensors');

    clearSavedState();
    const afterClear = loadSavedState(catalog);
    assert.equal(afterClear.restoredFromStorage, false);
  });
});
