import { describe, expect, it } from 'vitest';
import { advanceOneDay } from '../../src/lib/domain/clock';
import { createSeedState } from '../../src/lib/domain/seed';
import {
  loadState,
  saveState,
  STORAGE_KEY,
  type KeyValueStorage,
} from '../../src/lib/state/persistence';

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

const blockedStorage: KeyValueStorage = {
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
};

describe('Saved state survives a reload', () => {
  it('loads exactly the state that was saved', () => {
    const storage = memoryStorage();
    const tuesday = advanceOneDay(createSeedState());

    expect(saveState(storage, tuesday)).toBe(true);
    expect(loadState(storage)).toEqual({ state: tuesday, storageAvailable: true });
  });
});

describe('A first visit or an unusable save loads the seed', () => {
  it('loads the seed when nothing is saved', () => {
    expect(loadState(memoryStorage())).toEqual({
      state: createSeedState(),
      storageAvailable: true,
    });
  });

  it('loads the seed when the saved schema version is different', () => {
    const oldSave = JSON.stringify({ ...createSeedState(), schemaVersion: 0, today: '2026-10-09' });

    expect(loadState(memoryStorage({ [STORAGE_KEY]: oldSave })).state).toEqual(createSeedState());
  });

  it('loads the seed when the saved data is not valid JSON or not an object', () => {
    expect(loadState(memoryStorage({ [STORAGE_KEY]: '{broken' })).state).toEqual(createSeedState());
    expect(loadState(memoryStorage({ [STORAGE_KEY]: '42' })).state).toEqual(createSeedState());
  });
});

describe('Unavailable storage falls back to in-memory state', () => {
  it('loads the seed and reports storage as unavailable', () => {
    expect(loadState(blockedStorage)).toEqual({
      state: createSeedState(),
      storageAvailable: false,
    });
    expect(loadState(undefined).storageAvailable).toBe(false);
  });

  it('reports a failed save instead of throwing', () => {
    expect(saveState(blockedStorage, createSeedState())).toBe(false);
    expect(saveState(undefined, createSeedState())).toBe(false);
  });
});
