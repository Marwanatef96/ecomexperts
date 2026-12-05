import type { BundleCatalog, SavedSystemState } from '../types/bundle.ts';
import { buildInitialState, sanitizeSystemState } from './bundlePricing.ts';

export const STORAGE_KEY = 'wyze-security-bundle:v1';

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

    return {
      state: sanitizeSystemState(catalog, parsed),
      restoredFromStorage: true,
    };
  } catch {
    return { state: fallback, restoredFromStorage: false };
  }
}

export function saveSystemState(state: SavedSystemState): SavedSystemState {
  const payload: SavedSystemState = {
    ...state,
    savedAt: state.savedAt ?? new Date().toISOString(),
  };
  persistSystemState(payload);
  return payload;
}

/** Writes a state and reports whether browser persistence succeeded. */
export function persistSystemState(state: SavedSystemState): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    // The API save can still provide persistence when browser storage is blocked.
    return false;
  }
}

export function clearSavedState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
