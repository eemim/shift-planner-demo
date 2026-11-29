import { describe, expect, it } from 'vitest';
import { advanceOneDay, advanceOneWeek } from '../../src/lib/domain/clock';
import { createSeedState } from '../../src/lib/domain/seed';
import type { AppState } from '../../src/lib/domain/types';

// The seed starts on Mon 2026-10-05. Scripted orders arrive on Tue 10-06 and Thu 10-08.

function advanceDays(state: AppState, days: number): AppState {
  let current = state;
  for (let day = 0; day < days; day++) current = advanceOneDay(current);
  return current;
}

function orderIds(state: AppState): string[] {
  return state.orders.map((order) => order.id);
}

describe('The simulated clock skips weekends', () => {
  it('moves from Friday to Monday with +1 day', () => {
    const friday = advanceDays(createSeedState(), 4);

    expect(friday.today).toBe('2026-10-09');
    expect(advanceOneDay(friday).today).toBe('2026-10-12');
  });

  it('moves to the same weekday next week with +1 week', () => {
    expect(advanceOneWeek(createSeedState()).today).toBe('2026-10-12');
  });
});

describe('Scripted orders arrive when the clock reaches their date', () => {
  it('places nothing before the date and the order on the date', () => {
    const tuesday = advanceOneDay(createSeedState());

    expect(orderIds(createSeedState())).toEqual([]);
    expect(orderIds(tuesday)).toEqual(['order-1']);
    expect(tuesday.eventLog).toEqual([
      expect.objectContaining({ at: '2026-10-06', kind: 'order_received' }),
    ]);
  });

  it('places each order exactly once, also when +1 week jumps over both dates', () => {
    expect(orderIds(advanceDays(createSeedState(), 10))).toEqual(['order-1', 'order-2']);
    expect(orderIds(advanceOneWeek(createSeedState()))).toEqual(['order-1', 'order-2']);
  });

  it('logs a rejected order instead of placing it', () => {
    const seed = createSeedState();
    const firstEvent = seed.scheduledEvents[0];
    if (!firstEvent) throw new Error('The seed has no scripted events');
    const tooSoon = { ...firstEvent.order, date: '2026-10-07' };
    const state = { ...seed, scheduledEvents: [{ ...firstEvent, order: tooSoon }] };

    const tuesday = advanceOneDay(state);

    expect(tuesday.orders).toEqual([]);
    expect(tuesday.eventLog).toEqual([
      expect.objectContaining({ kind: 'order_rejected', reason: 'too_soon' }),
    ]);
  });
});
