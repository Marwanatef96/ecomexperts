import type {
  BundleCatalog,
  PlanOption,
  ProductItem,
  SavedSystemState,
  StepId,
} from '../types/bundle';

export const STORAGE_KEY = 'wyze-security-bundle:v1';

export function getQtyKey(productId: string, variantId?: string | null): string {
  return `${productId}:${variantId || 'default'}`;
}

export function buildInitialState(catalog: BundleCatalog): SavedSystemState {
  const quantities: Record<string, number> = {};
  const activeVariants: Record<string, string> = {};

  for (const product of catalog.products) {
    if (product.variants.length > 0) {
      activeVariants[product.id] = product.variants[0].id;
      for (const variant of product.variants) {
        quantities[getQtyKey(product.id, variant.id)] = variant.initialQty;
      }
    } else {
      quantities[getQtyKey(product.id, null)] = product.initialQty ?? 0;
    }
  }

  const defaultPlan =
    catalog.plans.find((p) => p.initialSelected) ?? catalog.plans[0];

  return {
    quantities,
    activeVariants,
    selectedPlanId: defaultPlan.id,
    openStepId: 'cameras',
  };
}

export function loadSavedState(
  catalog: BundleCatalog,
): { state: SavedSystemState; restoredFromStorage: boolean } {
  const fallback = buildInitialState(catalog);

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { state: fallback, restoredFromStorage: false };

    const parsed = JSON.parse(raw) as Partial<SavedSystemState>;
    if (!parsed || typeof parsed !== 'object') {
      return { state: fallback, restoredFromStorage: false };
    }

    const mergedQuantities: Record<string, number> = { ...fallback.quantities };
    if (parsed.quantities && typeof parsed.quantities === 'object') {
      for (const key of Object.keys(mergedQuantities)) {
        const val = parsed.quantities[key];
        if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
          mergedQuantities[key] = Math.floor(val);
        }
      }
    }

    // Enforce locked product constraints (e.g. required Wyze Sense Hub)
    for (const product of catalog.products) {
      if (product.locked) {
        const key = getQtyKey(product.id, null);
        mergedQuantities[key] = product.minQty ?? 1;
      }
    }

    const mergedActiveVariants: Record<string, string> = {
      ...fallback.activeVariants,
    };
    if (parsed.activeVariants && typeof parsed.activeVariants === 'object') {
      for (const product of catalog.products) {
        if (product.variants.length > 0) {
          const candidate = parsed.activeVariants[product.id];
          if (
            typeof candidate === 'string' &&
            product.variants.some((v) => v.id === candidate)
          ) {
            mergedActiveVariants[product.id] = candidate;
          }
        }
      }
    }

    const validPlan = catalog.plans.some((p) => p.id === parsed.selectedPlanId)
      ? (parsed.selectedPlanId as string)
      : fallback.selectedPlanId;

    const validSteps: Array<StepId | null> = [
      'cameras',
      'plan',
      'sensors',
      'protection',
      null,
    ];
    const openStepId = validSteps.includes(parsed.openStepId ?? 'cameras')
      ? (parsed.openStepId ?? 'cameras')
      : 'cameras';

    return {
      state: {
        quantities: mergedQuantities,
        activeVariants: mergedActiveVariants,
        selectedPlanId: validPlan,
        openStepId,
        savedAt: parsed.savedAt,
      },
      restoredFromStorage: true,
    };
  } catch {
    return { state: fallback, restoredFromStorage: false };
  }
}

export function saveSystemState(state: SavedSystemState): SavedSystemState {
  const payload: SavedSystemState = {
    ...state,
    savedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
  return payload;
}

export function clearSavedState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function getProductTotalQty(
  product: ProductItem,
  quantities: Record<string, number>,
): number {
  if (product.variants.length > 0) {
    return product.variants.reduce(
      (sum, variant) => sum + (quantities[getQtyKey(product.id, variant.id)] ?? 0),
      0,
    );
  }
  return quantities[getQtyKey(product.id, null)] ?? 0;
}

export function getStepSelectedCount(
  stepId: StepId,
  catalog: BundleCatalog,
  quantities: Record<string, number>,
  selectedPlanId: string,
): number {
  if (stepId === 'plan') {
    const plan = catalog.plans.find((p) => p.id === selectedPlanId);
    return plan && plan.price > 0 ? 1 : 0;
  }

  return catalog.products
    .filter((p) => p.stepId === stepId)
    .filter((p) => getProductTotalQty(p, quantities) > 0).length;
}

export interface ReviewLineItem {
  key: string;
  product: ProductItem;
  variantId: string | null;
  variantLabel: string | null;
  imageKey: string;
  quantity: number;
  lineCompareAtTotal: number | null;
  lineTotal: number;
}

export function getReviewLinesByCategory(
  catalog: BundleCatalog,
  quantities: Record<string, number>,
): Record<'cameras' | 'sensors' | 'accessories', ReviewLineItem[]> {
  const grouped: Record<'cameras' | 'sensors' | 'accessories', ReviewLineItem[]> = {
    cameras: [],
    sensors: [],
    accessories: [],
  };

  for (const product of catalog.products) {
    if (product.variants.length > 0) {
      for (const variant of product.variants) {
        const key = getQtyKey(product.id, variant.id);
        const qty = quantities[key] ?? 0;
        if (qty > 0) {
          grouped[product.category].push({
            key,
            product,
            variantId: variant.id,
            variantLabel: variant.label,
            imageKey: variant.imageKey,
            quantity: qty,
            lineCompareAtTotal:
              product.compareAtPrice != null ? product.compareAtPrice * qty : null,
            lineTotal: product.price * qty,
          });
        }
      }
    } else {
      const key = getQtyKey(product.id, null);
      const qty = quantities[key] ?? 0;
      if (qty > 0) {
        grouped[product.category].push({
          key,
          product,
          variantId: null,
          variantLabel: null,
          imageKey: product.imageKey,
          quantity: qty,
          lineCompareAtTotal:
            product.compareAtPrice != null ? product.compareAtPrice * qty : null,
          lineTotal: product.price * qty,
        });
      }
    }
  }

  return grouped;
}

export interface BundleTotals {
  compareAtTotal: number;
  saleTotal: number;
  savingsTotal: number;
  monthlyEstimate: number;
}

export function calculateBundleTotals(
  catalog: BundleCatalog,
  quantities: Record<string, number>,
  selectedPlan: PlanOption,
): BundleTotals {
  let compareAtTotal = 0;
  let saleTotal = 0;

  for (const product of catalog.products) {
    const qty = getProductTotalQty(product, quantities);
    if (qty <= 0) continue;

    const activeLine = product.price * qty;
    const origUnit = product.compareAtPrice ?? product.price;
    compareAtTotal += origUnit * qty;
    saleTotal += activeLine;
  }

  // Include first month of selected monitoring plan in bundle total & savings
  if (selectedPlan.price > 0) {
    compareAtTotal += selectedPlan.compareAtPrice ?? selectedPlan.price;
    saleTotal += selectedPlan.price;
  }

  const savingsTotal = Math.max(0, compareAtTotal - saleTotal);
  const monthlyEstimate = saleTotal > 0 ? saleTotal * (19.19 / 187.89) : 0;

  return {
    compareAtTotal,
    saleTotal,
    savingsTotal,
    monthlyEstimate,
  };
}

export function formatMoney(amount: number): string {
  return `$${amount.toFixed(2)}`;
}
