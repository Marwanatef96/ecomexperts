export type StepId = 'cameras' | 'plan' | 'sensors' | 'protection';

export interface ProductVariant {
  id: string;
  label: string;
  swatchKey: string;
  imageKey: string;
  initialQty: number;
}

export interface ProductItem {
  id: string;
  stepId: StepId;
  category: 'cameras' | 'sensors' | 'accessories';
  name: string;
  description: string;
  learnMoreDetails: string[];
  badge?: string | null;
  compareAtPrice?: number | null;
  price: number;
  /** Optional design-specific unit prices used only in the live summary and bundle total. */
  reviewUnitPrice?: number;
  reviewCompareAtPrice?: number | null;
  isFree?: boolean;
  locked?: boolean;
  minQty?: number;
  maxQty?: number;
  imageKey: string;
  imageAspect?: 'contain' | 'portrait' | 'square';
  initialQty?: number;
  variants: ProductVariant[];
}

export interface PlanOption {
  id: string;
  namePrefix: string;
  nameHighlight: string;
  description: string;
  features: string[];
  badge?: string | null;
  compareAtPrice?: number | null;
  price: number;
  billingCycle: string;
  iconKey: string;
  initialSelected?: boolean;
}

export interface StepConfig {
  id: StepId;
  stepNumber: number;
  title: string;
  iconKey: string;
  nextButtonLabel: string;
  nextStepId?: StepId;
  reviewCategoryLabel: string;
}

export interface BundleCatalog {
  heading: string;
  reviewEyebrow: string;
  reviewTitle: string;
  reviewSubtitle: string;
  shipping: {
    label: string;
    compareAtPrice: number;
    freeLabel: string;
    iconKey: string;
  };
  guarantee: {
    badgeImageKey: string;
    badgeAlt: string;
    financingPrefix: string;
    financingReferenceTotal: number;
    financingReferenceMonthly: number;
    checkoutLabel: string;
    saveLabel: string;
  };
  steps: StepConfig[];
  products: ProductItem[];
  plans: PlanOption[];
}

export interface SavedSystemState {
  /** Map of `${productId}:${variantId}` (or `${productId}:default`) -> quantity */
  quantities: Record<string, number>;
  /** Currently active variant chip per productId */
  activeVariants: Record<string, string>;
  /** Selected plan id */
  selectedPlanId: string;
  /** Currently expanded step (or null if all collapsed) */
  openStepId: StepId | null;
  /** Timestamp when saved */
  savedAt?: string;
}
