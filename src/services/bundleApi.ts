import localCatalog from '../data/bundleData.json';
import type { BundleCatalog, PlanOption, SavedSystemState } from '../types/bundle';
import { validateBundleCatalog } from '../utils/catalogValidation';
import {
  calculateBundleTotals,
  getCheckoutValidationError,
  getReviewLinesByCategory,
  type BundleTotals,
  type ReviewLineItem,
} from '../utils/bundlePricing';

const SYSTEM_ID_KEY = 'wyze-security-bundle:system-id';
const SYSTEM_ID_RE = /^wyze-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

class ApiResponseError extends Error {}

async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timeout);
  }
}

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
  const params = new URLSearchParams(window.location.search);
  const urlId = params.get('system');
  if (urlId && SYSTEM_ID_RE.test(urlId)) {
    try {
      window.localStorage.setItem(SYSTEM_ID_KEY, urlId);
    } catch {
      // The URL still carries the saved-system capability.
    }
    return urlId;
  }

  const existing = getStoredSystemId();
  if (existing) return existing;

  try {
    const generated = `wyze-${window.crypto.randomUUID()}`;
    window.localStorage.setItem(SYSTEM_ID_KEY, generated);
    return generated;
  } catch {
    // Never reuse a shared fallback ID; localStorage may be blocked, but an API save
    // can still work and the returned ID will be placed in the URL.
    try {
      return `wyze-${window.crypto.randomUUID()}`;
    } catch {
      return '';
    }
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
    const res = await fetchWithTimeout('/api/bundle', {}, 1800);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as BundleCatalog;
    validateBundleCatalog(data);
    return { catalog: data, source: 'api' };
  } catch {
    return { catalog: localCatalog as BundleCatalog, source: 'local' };
  }
}

export async function fetchSavedSystemFromApi(
  systemId: string,
): Promise<SavedSystemState | null> {
  try {
    const res = await fetchWithTimeout(
      `/api/systems/${encodeURIComponent(systemId)}`,
      {},
      1800,
    );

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
    const res = await fetchWithTimeout(
      `/api/systems/${encodeURIComponent(systemId)}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state),
      },
      2000,
    );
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
    const res = await fetchWithTimeout(
      '/api/checkout',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quantities: state.quantities,
          activeVariants: state.activeVariants,
          selectedPlanId: state.selectedPlanId,
          openStepId: state.openStepId,
        }),
      },
      2500,
    );

    if (res.ok) {
      const data = (await res.json()) as Omit<CheckoutConfirmation, 'source'>;
      return { ...data, source: 'api' };
    }
    if (res.status !== 404) {
      const payload = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new ApiResponseError(payload?.error ?? `Checkout failed (HTTP ${res.status}).`);
    }
  } catch (error) {
    if (error instanceof ApiResponseError) throw error;
    // Fallback to client calculation when running static without API
  }

  const grouped = getReviewLinesByCategory(catalog, state.quantities);
  const checkoutError = getCheckoutValidationError(
    catalog,
    state.quantities,
    selectedPlan,
  );
  if (checkoutError) throw new Error(checkoutError);
  const lineItems = [
    ...grouped.cameras,
    ...grouped.sensors,
    ...grouped.accessories,
  ];
  const totals = calculateBundleTotals(catalog, state.quantities, selectedPlan);

  return {
    orderId: `WYZ-${window.crypto.randomUUID().replaceAll('-', '').slice(0, 16).toUpperCase()}`,
    status: 'confirmed',
    createdAt: new Date().toISOString(),
    lineItems,
    selectedPlan,
    totals,
    source: 'local',
  };
}
