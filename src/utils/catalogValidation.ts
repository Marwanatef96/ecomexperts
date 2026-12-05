import type { BundleCatalog, ProductItem } from '../types/bundle.ts';

export class BundleCatalogValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BundleCatalogValidationError';
  }
}

function assertMoney(value: unknown, label: string): asserts value is number {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < 0 ||
    Math.abs(value * 100 - Math.round(value * 100)) > 1e-7
  ) {
    throw new BundleCatalogValidationError(`${label} must be a non-negative amount in cents.`);
  }
}

function validateQuantitySeed(
  product: ProductItem,
  quantity: unknown,
  label: string,
): void {
  const min = product.minQty ?? 0;
  const max = product.maxQty ?? 99;
  if (!Number.isInteger(min) || min < 0 || !Number.isInteger(max) || max < min) {
    throw new BundleCatalogValidationError(`${product.id} has an invalid quantity range.`);
  }
  if (
    typeof quantity !== 'number' ||
    !Number.isInteger(quantity) ||
    quantity < 0 ||
    quantity > max ||
    (quantity > 0 && quantity < min)
  ) {
    throw new BundleCatalogValidationError(`${label} is outside ${product.id}'s quantity range.`);
  }
}

export function validateBundleCatalog(catalog: BundleCatalog): void {
  const stepIds = new Set(catalog.steps.map((step) => step.id));
  if (catalog.steps.length !== 4 || stepIds.size !== catalog.steps.length) {
    throw new BundleCatalogValidationError('Catalog must define four uniquely identified steps.');
  }

  const productIds = new Set<string>();
  for (const product of catalog.products) {
    if (productIds.has(product.id)) {
      throw new BundleCatalogValidationError(`Duplicate product id: ${product.id}.`);
    }
    productIds.add(product.id);

    if (!stepIds.has(product.stepId)) {
      throw new BundleCatalogValidationError(`${product.id} references an unknown step.`);
    }
    const expectedCategory = product.stepId === 'protection' ? 'accessories' : product.stepId;
    if (product.category !== expectedCategory) {
      throw new BundleCatalogValidationError(`${product.id} has a category that does not match its step.`);
    }

    assertMoney(product.price, `${product.id}.price`);
    if (product.compareAtPrice != null) {
      assertMoney(product.compareAtPrice, `${product.id}.compareAtPrice`);
      if (product.compareAtPrice < product.price) {
        throw new BundleCatalogValidationError(`${product.id} compare-at price is below its price.`);
      }
    }

    if (product.variants.length > 0) {
      const variantIds = new Set<string>();
      for (const variant of product.variants) {
        if (variantIds.has(variant.id)) {
          throw new BundleCatalogValidationError(`${product.id} has duplicate variant id ${variant.id}.`);
        }
        variantIds.add(variant.id);
        validateQuantitySeed(product, variant.initialQty, `${product.id}/${variant.id} initial quantity`);
      }
    } else {
      validateQuantitySeed(product, product.initialQty ?? 0, `${product.id} initial quantity`);
    }

    if (product.locked && product.variants.length > 0) {
      throw new BundleCatalogValidationError(`${product.id} cannot be both locked and variant-based.`);
    }
    if (product.locked && (product.initialQty ?? 0) !== (product.minQty ?? 1)) {
      throw new BundleCatalogValidationError(`${product.id} locked quantity must match its minimum.`);
    }
  }

  const planIds = new Set<string>();
  let defaultPlanCount = 0;
  for (const plan of catalog.plans) {
    if (planIds.has(plan.id)) {
      throw new BundleCatalogValidationError(`Duplicate plan id: ${plan.id}.`);
    }
    planIds.add(plan.id);
    assertMoney(plan.price, `${plan.id}.price`);
    if (plan.compareAtPrice != null) {
      assertMoney(plan.compareAtPrice, `${plan.id}.compareAtPrice`);
      if (plan.compareAtPrice < plan.price) {
        throw new BundleCatalogValidationError(`${plan.id} compare-at price is below its price.`);
      }
    }
    if (plan.initialSelected) defaultPlanCount += 1;
  }
  if (catalog.plans.length === 0 || defaultPlanCount !== 1) {
    throw new BundleCatalogValidationError('Catalog must define plans and exactly one default plan.');
  }

  assertMoney(catalog.shipping.compareAtPrice, 'shipping.compareAtPrice');
  assertMoney(catalog.guarantee.financingReferenceTotal, 'financingReferenceTotal');
  assertMoney(catalog.guarantee.financingReferenceMonthly, 'financingReferenceMonthly');
  if (catalog.guarantee.financingReferenceTotal === 0) {
    throw new BundleCatalogValidationError('financingReferenceTotal must be greater than zero.');
  }
}
