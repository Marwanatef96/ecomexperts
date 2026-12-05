import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import rawCatalog from '../data/bundleData.json' with { type: 'json' };
import type { BundleCatalog } from '../types/bundle.ts';
import { validateBundleCatalog } from './catalogValidation.ts';
import {
  buildInitialState,
  calculateBundleTotals,
  getQtyKey,
  getReviewLinesByCategory,
  getStepSelectedCount,
  sanitizeSystemState,
} from './bundlePricing.ts';
import {
  clearSavedState,
  loadSavedState,
  persistSystemState,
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
    assert.doesNotThrow(() => validateBundleCatalog(catalog));
    const brokenCatalog = structuredClone(catalog);
    brokenCatalog.products[0].price = -1;
    assert.throws(() => validateBundleCatalog(brokenCatalog), /non-negative amount/);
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

    assert.equal(
      getStepSelectedCount('plan', catalog, state.quantities, 'no-plan'),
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

    // The card, review line, checkout preview, and totals all share catalog unit prices.
    assert.equal(totals.saleTotal.toFixed(2), '209.87');
    assert.equal(totals.compareAtTotal.toFixed(2), '260.79');
    assert.equal(totals.savingsTotal.toFixed(2), '50.92');
    assert.equal(totals.monthlyEstimate.toFixed(2), '21.43');

    const panLine = getReviewLinesByCategory(catalog, state.quantities).cameras.find(
      (line) => line.product.id === 'wyze-cam-pan-v3',
    );
    assert.equal(panLine?.lineTotal.toFixed(2), '69.96');
    assert.equal(panLine?.lineCompareAtTotal?.toFixed(2), '79.96');
  });

  it('preserves a deliberately collapsed accordion when sanitizing saved state', () => {
    const state = buildInitialState(catalog);
    const collapsed = sanitizeSystemState(catalog, { ...state, openStepId: null });
    assert.equal(collapsed.openStepId, null);
  });

  it('clamps restored quantities to catalog limits and rejects invalid API quantities', () => {
    const state = buildInitialState(catalog);
    const restored = sanitizeSystemState(catalog, {
      ...state,
      quantities: {
        ...state.quantities,
        'wyze-sense-hub:default': 8,
      },
    });
    assert.equal(restored.quantities['wyze-sense-hub:default'], 1);

    assert.throws(
      () => sanitizeSystemState(catalog, {
        ...state,
        quantities: { ...state.quantities, 'wyze-sense-hub:default': 8 },
      }, { strict: true }),
      /outside its allowed range/,
    );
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

  it('reports when localStorage is unavailable so the UI can avoid a false success', () => {
    const originalStorage = window.localStorage;
    Object.defineProperty(window, 'localStorage', {
      value: {
        setItem: () => {
          throw new Error('Storage is blocked');
        },
      },
      configurable: true,
    });

    try {
      assert.equal(persistSystemState(buildInitialState(catalog)), false);
    } finally {
      Object.defineProperty(window, 'localStorage', {
        value: originalStorage,
        configurable: true,
      });
    }
  });
});
