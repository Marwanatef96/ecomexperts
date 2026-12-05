import type {
  BundleCatalog,
  PlanOption,
  ProductItem,
  SavedSystemState,
  StepId,
} from '../types/bundle.ts';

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

export function sanitizeSystemState(
  catalog: BundleCatalog,
  candidate: Partial<SavedSystemState>,
): SavedSystemState {
  const fallback = buildInitialState(catalog);
  const quantities: Record<string, number> = { ...fallback.quantities };

  if (candidate.quantities && typeof candidate.quantities === 'object') {
    for (const key of Object.keys(quantities)) {
      const val = candidate.quantities[key];
      if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
        quantities[key] = Math.min(99, Math.floor(val));
      }
    }
  }

  // Enforce locked product constraints (e.g. required Wyze Sense Hub)
  for (const product of catalog.products) {
    if (product.locked) {
      quantities[getQtyKey(product.id, null)] = product.minQty ?? 1;
    }
  }

  const activeVariants: Record<string, string> = { ...fallback.activeVariants };
  if (candidate.activeVariants && typeof candidate.activeVariants === 'object') {
    for (const product of catalog.products) {
      if (product.variants.length > 0) {
        const selected = candidate.activeVariants[product.id];
        if (
          typeof selected === 'string' &&
          product.variants.some((v) => v.id === selected)
        ) {
          activeVariants[product.id] = selected;
        }
      }
    }
  }

  const selectedPlanId = catalog.plans.some(
    (p) => p.id === candidate.selectedPlanId,
  )
    ? (candidate.selectedPlanId as string)
    : fallback.selectedPlanId;

  const validSteps: Array<StepId | null> = [
    'cameras',
    'plan',
    'sensors',
    'protection',
    null,
  ];
  const openStepId = validSteps.includes(candidate.openStepId ?? 'cameras')
    ? (candidate.openStepId ?? 'cameras')
    : 'cameras';

  return {
    quantities,
    activeVariants,
    selectedPlanId,
    openStepId,
    savedAt: candidate.savedAt,
  };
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

function getReviewUnitPrice(product: ProductItem): number {
  return product.reviewUnitPrice ?? product.price;
}

function getReviewCompareAtPrice(product: ProductItem): number | null {
  return product.reviewCompareAtPrice ?? product.compareAtPrice ?? null;
}

export function getAllReviewSlotsByCategory(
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
        grouped[product.category].push({
          key,
          product,
          variantId: variant.id,
          variantLabel: variant.label,
          imageKey: variant.imageKey,
          quantity: qty,
          lineCompareAtTotal:
            getReviewCompareAtPrice(product) != null
              ? getReviewCompareAtPrice(product)! * qty
              : null,
          lineTotal: getReviewUnitPrice(product) * qty,
        });
      }
    } else {
      const key = getQtyKey(product.id, null);
      const qty = quantities[key] ?? 0;
      grouped[product.category].push({
        key,
        product,
        variantId: null,
        variantLabel: null,
        imageKey: product.imageKey,
        quantity: qty,
        lineCompareAtTotal:
          getReviewCompareAtPrice(product) != null
            ? getReviewCompareAtPrice(product)! * qty
            : null,
        lineTotal: getReviewUnitPrice(product) * qty,
      });
    }
  }

  return grouped;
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
              getReviewCompareAtPrice(product) != null
                ? getReviewCompareAtPrice(product)! * qty
                : null,
            lineTotal: getReviewUnitPrice(product) * qty,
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
            getReviewCompareAtPrice(product) != null
              ? getReviewCompareAtPrice(product)! * qty
              : null,
          lineTotal: getReviewUnitPrice(product) * qty,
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

    const activeLine = getReviewUnitPrice(product) * qty;
    const origUnit =
      getReviewCompareAtPrice(product) ?? getReviewUnitPrice(product);
    compareAtTotal += origUnit * qty;
    saleTotal += activeLine;
  }

  // Include first month of selected monitoring plan in bundle total & savings
  if (selectedPlan.price > 0) {
    compareAtTotal += selectedPlan.compareAtPrice ?? selectedPlan.price;
    saleTotal += selectedPlan.price;
  }

  const savingsTotal = Math.max(0, compareAtTotal - saleTotal);
  const monthlyEstimate =
    saleTotal > 0 && catalog.guarantee.financingReferenceTotal > 0
      ? saleTotal *
        (catalog.guarantee.financingReferenceMonthly /
          catalog.guarantee.financingReferenceTotal)
      : 0;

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
