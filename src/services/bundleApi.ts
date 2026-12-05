import localCatalog from '../data/bundleData.json';
import type { BundleCatalog, PlanOption, SavedSystemState } from '../types/bundle';
import {
  calculateBundleTotals,
  getReviewLinesByCategory,
  type BundleTotals,
  type ReviewLineItem,
} from '../utils/bundlePricing';

const SYSTEM_ID_KEY = 'wyze-security-bundle:system-id';
const SYSTEM_ID_RE = /^[a-zA-Z0-9_-]{4,64}$/;

export interface CheckoutConfirmation {
  orderId: string;
  status: 'confirmed';
  createdAt: string;
  lineItems: ReviewLineItem[];
  selectedPlan: PlanOption;
  totals: BundleTotals;
  source: 'api' | 'local';
}

export function getStoredSystemId(): string | null {
  try {
    const existing = window.localStorage.getItem(SYSTEM_ID_KEY);
    return existing && SYSTEM_ID_RE.test(existing) ? existing : null;
  } catch {
    return null;
  }
}

export function clearStoredSystemId(): void {
  try {
    window.localStorage.removeItem(SYSTEM_ID_KEY);
  } catch {
    // Ignore
  }
}

export function getOrCreateSystemId(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const urlId = params.get('system');
    if (urlId && SYSTEM_ID_RE.test(urlId)) {
      window.localStorage.setItem(SYSTEM_ID_KEY, urlId);
      return urlId;
    }

    const existing = getStoredSystemId();
    if (existing) {
      return existing;
    }

    const generated = `wyze-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(SYSTEM_ID_KEY, generated);
    return generated;
  } catch {
    return 'wyze-default';
  }
}

export function getSharedSystemIdFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('system');
    return id && SYSTEM_ID_RE.test(id) ? id : null;
  } catch {
    return null;
  }
}

export async function fetchBundleCatalog(): Promise<{
  catalog: BundleCatalog;
  source: 'api' | 'local';
}> {
  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 1800);
    const res = await fetch('/api/bundle', { signal: controller.signal });
    window.clearTimeout(timeout);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as BundleCatalog;
    return { catalog: data, source: 'api' };
  } catch {
    return { catalog: localCatalog as BundleCatalog, source: 'local' };
  }
}

export async function fetchSavedSystemFromApi(
  systemId: string,
): Promise<SavedSystemState | null> {
  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 1800);
    const res = await fetch(`/api/systems/${encodeURIComponent(systemId)}`, {
      signal: controller.signal,
    });
    window.clearTimeout(timeout);

    if (!res.ok) return null;
    const payload = (await res.json()) as { state?: SavedSystemState };
    return payload.state ?? null;
  } catch {
    return null;
  }
}

export async function saveSystemToApi(
  systemId: string,
  state: SavedSystemState,
): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`/api/systems/${encodeURIComponent(systemId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
      signal: controller.signal,
    });
    window.clearTimeout(timeout);
    return res.ok;
  } catch {
    return false;
  }
}

export async function submitCheckout(
  catalog: BundleCatalog,
  state: SavedSystemState,
): Promise<CheckoutConfirmation> {
  const selectedPlan =
    catalog.plans.find((p) => p.id === state.selectedPlanId) ?? catalog.plans[0];

  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 2500);
    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quantities: state.quantities,
        activeVariants: state.activeVariants,
        selectedPlanId: state.selectedPlanId,
        openStepId: state.openStepId,
      }),
      signal: controller.signal,
    });
    window.clearTimeout(timeout);

    if (res.ok) {
      const data = (await res.json()) as Omit<CheckoutConfirmation, 'source'>;
      return { ...data, source: 'api' };
    }
  } catch {
    // Fallback to client calculation when running static without API
  }

  const grouped = getReviewLinesByCategory(catalog, state.quantities);
  const lineItems = [
    ...grouped.cameras,
    ...grouped.sensors,
    ...grouped.accessories,
  ];
  const totals = calculateBundleTotals(catalog, state.quantities, selectedPlan);

  return {
    orderId: `WYZ-${Math.random().toString(16).slice(2, 8).toUpperCase()}`,
    status: 'confirmed',
    createdAt: new Date().toISOString(),
    lineItems,
    selectedPlan,
    totals,
    source: 'local',
  };
}
