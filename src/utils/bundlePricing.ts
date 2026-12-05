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

export class BundleStateValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BundleStateValidationError';
  }
}

export interface SanitizeStateOptions {
  /** Reject unknown keys and invalid values instead of repairing persisted client state. */
  strict?: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeQuantity(product: ProductItem, value: number): number {
  if (product.locked) return product.minQty ?? 1;
  if (value <= 0) return 0;
  return Math.min(product.maxQty ?? 99, Math.max(product.minQty ?? 0, Math.floor(value)));
}

export function sanitizeSystemState(
  catalog: BundleCatalog,
  candidate: unknown,
  options: SanitizeStateOptions = {},
): SavedSystemState {
  const { strict = false } = options;
  if (!isRecord(candidate)) {
    throw new BundleStateValidationError('System state must be a JSON object.');
  }

  const fallback = buildInitialState(catalog);
  const candidateQuantities = candidate.quantities;
  if (strict && !isRecord(candidateQuantities)) {
    throw new BundleStateValidationError('Quantities must be a JSON object.');
  }
  const usableQuantities = isRecord(candidateQuantities) ? candidateQuantities : undefined;

  const knownQuantityKeys = new Set(Object.keys(fallback.quantities));
  if (strict && usableQuantities) {
    const unknownKey = Object.keys(usableQuantities).find((key) => !knownQuantityKeys.has(key));
    if (unknownKey) {
      throw new BundleStateValidationError(`Unknown quantity key: ${unknownKey}.`);
    }
  }

  const quantities: Record<string, number> = {};

  for (const product of catalog.products) {
    const slots = product.variants.length > 0
      ? product.variants.map((variant) => ({
          key: getQtyKey(product.id, variant.id),
          minQty: product.minQty ?? 0,
          maxQty: product.maxQty ?? 99,
        }))
      : [{
          key: getQtyKey(product.id, null),
          minQty: product.minQty ?? 0,
          maxQty: product.maxQty ?? 99,
        }];

    for (const slot of slots) {
      const value = usableQuantities?.[slot.key];
      if (value === undefined) {
        quantities[slot.key] = strict ? 0 : fallback.quantities[slot.key];
        continue;
      }

      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        if (strict) throw new BundleStateValidationError(`Invalid quantity for ${slot.key}.`);
        quantities[slot.key] = fallback.quantities[slot.key];
        continue;
      }
      if (strict && (!Number.isInteger(value) || value > slot.maxQty || (value > 0 && value < slot.minQty))) {
        throw new BundleStateValidationError(`Quantity for ${slot.key} is outside its allowed range.`);
      }
      if (!strict && (value > slot.maxQty || (value > 0 && value < slot.minQty))) {
        quantities[slot.key] = normalizeQuantity(product, value);
        continue;
      }
      quantities[slot.key] = normalizeQuantity(product, value);
    }
  }

  // Enforce locked product constraints (e.g. required Wyze Sense Hub)
  for (const product of catalog.products) {
    if (product.locked) {
      quantities[getQtyKey(product.id, null)] = product.minQty ?? 1;
    }
  }

  const activeVariants: Record<string, string> = { ...fallback.activeVariants };
  if (strict && candidate.activeVariants !== undefined && !isRecord(candidate.activeVariants)) {
    throw new BundleStateValidationError('Active variants must be a JSON object.');
  }
  const usableActiveVariants = isRecord(candidate.activeVariants)
    ? candidate.activeVariants
    : undefined;
  if (usableActiveVariants) {
    if (strict) {
      for (const productId of Object.keys(usableActiveVariants)) {
        const product = catalog.products.find((item) => item.id === productId);
        const variantId = usableActiveVariants[productId];
        if (
          !product ||
          product.variants.length === 0 ||
          typeof variantId !== 'string' ||
          !product.variants.some((variant) => variant.id === variantId)
        ) {
          throw new BundleStateValidationError(`Invalid active variant for ${productId}.`);
        }
      }
    }
    for (const product of catalog.products) {
      if (product.variants.length > 0) {
        const selected = usableActiveVariants[product.id];
        if (
          typeof selected === 'string' &&
          product.variants.some((v) => v.id === selected)
        ) {
          activeVariants[product.id] = selected;
        } else if (strict && selected !== undefined) {
          throw new BundleStateValidationError(`Invalid active variant for ${product.id}.`);
        }
      }
    }
  }

  const hasValidPlan = catalog.plans.some((p) => p.id === candidate.selectedPlanId);
  if (strict && !hasValidPlan) {
    throw new BundleStateValidationError('A valid selectedPlanId is required.');
  }
  const selectedPlanId = hasValidPlan
    ? (candidate.selectedPlanId as string)
    : fallback.selectedPlanId;

  const validSteps: Array<StepId | null> = [
    'cameras',
    'plan',
    'sensors',
    'protection',
    null,
  ];
  const candidateOpenStep = candidate.openStepId;
  if (
    strict &&
    candidateOpenStep !== undefined &&
    candidateOpenStep !== null &&
    !validSteps.includes(candidateOpenStep as StepId)
  ) {
    throw new BundleStateValidationError('Invalid openStepId.');
  }
  const openStepId = candidateOpenStep === null
    ? null
    : validSteps.includes(candidateOpenStep as StepId)
      ? (candidateOpenStep as StepId)
      : 'cameras';

  return {
    quantities,
    activeVariants,
    selectedPlanId,
    openStepId,
    savedAt: typeof candidate.savedAt === 'string' ? candidate.savedAt : undefined,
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
    return plan ? 1 : 0;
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

function multiplyMoney(unitPrice: number, quantity: number): number {
  return (Math.round(unitPrice * 100) * quantity) / 100;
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
            product.compareAtPrice != null
              ? multiplyMoney(product.compareAtPrice, qty)
              : null,
          lineTotal: multiplyMoney(product.price, qty),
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
          product.compareAtPrice != null
            ? multiplyMoney(product.compareAtPrice, qty)
            : null,
        lineTotal: multiplyMoney(product.price, qty),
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
              product.compareAtPrice != null
                ? multiplyMoney(product.compareAtPrice, qty)
                : null,
            lineTotal: multiplyMoney(product.price, qty),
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
            product.compareAtPrice != null
              ? multiplyMoney(product.compareAtPrice, qty)
              : null,
          lineTotal: multiplyMoney(product.price, qty),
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
  let compareAtCents = 0;
  let saleCents = 0;

  for (const product of catalog.products) {
    const qty = getProductTotalQty(product, quantities);
    if (qty <= 0) continue;

    const saleUnitCents = Math.round(product.price * 100);
    const compareUnitCents = Math.round(
      (product.compareAtPrice ?? product.price) * 100,
    );
    compareAtCents += compareUnitCents * qty;
    saleCents += saleUnitCents * qty;
  }

  // Include first month of selected monitoring plan in bundle total & savings
  if (selectedPlan.price > 0) {
    compareAtCents += Math.round(
      (selectedPlan.compareAtPrice ?? selectedPlan.price) * 100,
    );
    saleCents += Math.round(selectedPlan.price * 100);
  }

  const compareAtTotal = compareAtCents / 100;
  const saleTotal = saleCents / 100;
  const savingsTotal = Math.max(0, compareAtCents - saleCents) / 100;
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

export function getCheckoutValidationError(
  catalog: BundleCatalog,
  quantities: Record<string, number>,
  selectedPlan: PlanOption,
): string | null {
  const hasSelectableHardware = catalog.products.some(
    (product) =>
      !product.locked && getProductTotalQty(product, quantities) > 0,
  );
  if (!hasSelectableHardware && selectedPlan.price === 0) {
    return 'Select at least one camera, sensor, accessory, or paid plan before checkout.';
  }
  return null;
}

export function formatMoney(amount: number): string {
  return `$${amount.toFixed(2)}`;
}
