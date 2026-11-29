import { beforeEach, describe, expect, it } from 'vitest';
import { createSeedState } from '../../src/lib/domain/seed';
import { appStore } from '../../src/lib/state/appStore.svelte';

// Node has no localStorage, so the store runs on its in-memory fallback here.
// The store is a single shared instance, so every test starts from a reset.
beforeEach(() => {
  appStore.resetDemo();
});

describe('The clock controls move the simulated date', () => {
  it('advances by one workday and by one week', () => {
    appStore.advanceOneDay();
    expect(appStore.state.today).toBe('2026-10-06');

    appStore.advanceOneWeek();
    expect(appStore.state.today).toBe('2026-10-13');
  });
});

describe('Reset demo restores the seed', () => {
  it('discards the clock and the orders that arrived', () => {
    appStore.advanceOneWeek();
    expect(appStore.state.orders).toHaveLength(2);

    appStore.resetDemo();

    expect(appStore.state).toEqual(createSeedState());
  });
});

describe('Without storage the store keeps working in memory', () => {
  it('reports storage as unavailable', () => {
    appStore.advanceOneDay();

    expect(appStore.storageAvailable).toBe(false);
  });
});
