import { describe, expect, it } from 'vitest';
import {
  advanceOneDay,
  advanceOneWeek,
  canAdvanceOneDay,
  canAdvanceOneWeek,
} from '../../src/lib/domain/clock';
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

describe('The clock stops at the end of the leveling period', () => {
  // The period runs from Mon 2026-10-05 for 6 weeks; its last workday is Fri 2026-11-13.
  const atDay = (today: string): AppState => ({ ...createSeedState(), today });

  it('moves by a day up to the last workday, then no further', () => {
    expect(canAdvanceOneDay(atDay('2026-11-12'))).toBe(true);
    expect(advanceOneDay(atDay('2026-11-12')).today).toBe('2026-11-13');
    expect(canAdvanceOneDay(atDay('2026-11-13'))).toBe(false);
    expect(advanceOneDay(atDay('2026-11-13')).today).toBe('2026-11-13');
  });

  it('moves by a week only while the week after stays in the period', () => {
    expect(canAdvanceOneWeek(atDay('2026-11-06'))).toBe(true);
    expect(canAdvanceOneWeek(atDay('2026-11-09'))).toBe(false);
    expect(advanceOneWeek(atDay('2026-11-09')).today).toBe('2026-11-09');
  });
});

describe('Scripted orders arrive when the clock reaches their date', () => {
  it('places an order on its date, and not the later ones yet', () => {
    const tuesday = advanceOneDay(createSeedState());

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
    if (firstEvent?.kind !== 'incoming_order') throw new Error('The seed starts with an order');
    const tooSoon = { ...firstEvent.order, date: '2026-10-07' };
    const state = { ...seed, scheduledEvents: [{ ...firstEvent, order: tooSoon }] };

    const tuesday = advanceOneDay(state);

    expect(tuesday.orders).toEqual([]);
    expect(tuesday.eventLog).toEqual([
      expect.objectContaining({ kind: 'order_rejected', reason: 'too_soon' }),
    ]);
  });
});

describe('The scripted sick call happens on its own date', () => {
  // Tommi (emp-04) calls in sick on Fri 2026-10-16, for Fri, Mon and Tue.
  const SICK_DATES = ['2026-10-16', '2026-10-19', '2026-10-20'];
  const sickDates = (state: AppState) =>
    state.absences
      .filter((absence) => absence.employeeId === 'emp-04')
      .map((absence) => absence.date);

  it('reports Tommi sick when the clock reaches Friday of week 2, and not before', () => {
    const thursday = advanceDays(createSeedState(), 8);

    expect(sickDates(thursday)).toEqual([]);
    expect(sickDates(advanceOneDay(thursday))).toEqual(SICK_DATES);
  });

  it('dates the report on Friday also when +1 week jumps past it', () => {
    const nextThursday = advanceOneWeek(advanceDays(createSeedState(), 8));

    expect(nextThursday.today).toBe('2026-10-22');
    expect(sickDates(nextThursday)).toEqual(SICK_DATES);
    expect(nextThursday.eventLog.at(-1)).toEqual(
      expect.objectContaining({ at: '2026-10-16', kind: 'sick_reported' }),
    );
  });
});
