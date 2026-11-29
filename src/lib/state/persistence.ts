// Persistence: saves the app state as versioned JSON in browser storage and loads it back.
// Every storage call can fail (private mode, blocked site data, full quota), so failures
// fall back to the seed in memory and report `storageAvailable: false` instead of throwing.
import { createSeedState, SCHEMA_VERSION } from '../domain/seed';
import type { AppState } from '../domain/types';

export const STORAGE_KEY = 'cleaning-shift-planner/state';

/** The part of the Web Storage API we use; `localStorage` fits it, and so do test fakes. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface LoadedState {
  state: AppState;
  storageAvailable: boolean;
}

// Only this app writes under STORAGE_KEY, and every change to the state's shape bumps
// SCHEMA_VERSION, so a matching version is enough to trust the saved shape.
function isCurrentAppState(value: unknown): value is AppState {
  return (
    typeof value === 'object' &&
    value !== null &&
    'schemaVersion' in value &&
    value.schemaVersion === SCHEMA_VERSION
  );
}

function parseSavedState(saved: string): AppState | null {
  try {
    const parsed: unknown = JSON.parse(saved);
    return isCurrentAppState(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** The saved state, or the seed on a first visit, an older schema version or broken data. */
export function loadState(storage: KeyValueStorage | undefined): LoadedState {
  if (!storage) return { state: createSeedState(), storageAvailable: false };
  let saved: string | null;
  try {
    saved = storage.getItem(STORAGE_KEY);
  } catch {
    return { state: createSeedState(), storageAvailable: false };
  }
  const state = saved === null ? null : parseSavedState(saved);
  return { state: state ?? createSeedState(), storageAvailable: true };
}

/** Saves the state; returns false when storage is unavailable. */
export function saveState(storage: KeyValueStorage | undefined, state: AppState): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
