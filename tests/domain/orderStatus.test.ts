import { describe, expect, it } from 'vitest';
import { orderStatuses, type OrderStatus } from '../../src/lib/domain/orderStatus';
import { approvePlan, draftPlan, storeDraftPlan } from '../../src/lib/domain/plans';
import { createSeedState } from '../../src/lib/domain/seed';
import type { AppState, Assignment, Order } from '../../src/lib/domain/types';
import { assign, JAKE, job, PETRI } from './scheduleFixtures';

const BLOCK_1 = { startDate: '2026-10-05', endDate: '2026-10-25' };

const seed = createSeedState();
// The two scripted orders: Kokkonen in week 3 (block 1) and Lindroos in week 4 (block 2).
const [WEEK_3_ORDER, WEEK_4_ORDER] = seed.scheduledEvents.map((event) => event.order) as [
  Order,
  Order,
];
const withOrders: AppState = { ...seed, orders: [WEEK_3_ORDER, WEEK_4_ORDER] };

const week3OrderAssignment = assign(
  job(WEEK_3_ORDER.date, WEEK_3_ORDER.slot, WEEK_3_ORDER.customerId),
  PETRI,
  JAKE,
);
const otherAssignment = assign(job('2026-10-05', 'AM'), PETRI, JAKE);

function drafted(assignments: Assignment[]): AppState {
  return storeDraftPlan(withOrders, BLOCK_1, assignments);
}

function approved(assignments: Assignment[]): AppState {
  const state = drafted(assignments);
  return approvePlan(state, draftPlan(state)?.id ?? '');
}

function statusOfWeek3Order(state: AppState): OrderStatus | undefined {
  return orderStatuses(state).find((entry) => entry.order.id === WEEK_3_ORDER.id)?.status;
}

describe('An order no plan covers yet is pending for the next schedule', () => {
  it('keeps every order pending before the first plan', () => {
    expect(orderStatuses(withOrders).map((entry) => entry.status)).toEqual([
      { kind: 'pending' },
      { kind: 'pending' },
    ]);
  });

  it('keeps an order after the published block pending', () => {
    const status = orderStatuses(approved([week3OrderAssignment])).find(
      (entry) => entry.order.id === WEEK_4_ORDER.id,
    )?.status;
    expect(status).toEqual({ kind: 'pending' });
  });
});

describe('An order assigned in a plan is planned', () => {
  it('is planned in the draft when the draft assigns it', () => {
    const state = drafted([week3OrderAssignment]);
    expect(statusOfWeek3Order(state)).toEqual({
      kind: 'planned',
      planId: draftPlan(state)?.id,
      planStatus: 'draft',
    });
  });

  it('stays planned once the plan is approved', () => {
    expect(statusOfWeek3Order(approved([week3OrderAssignment]))).toMatchObject({
      kind: 'planned',
      planStatus: 'approved',
    });
  });
});

describe('An order that arrived after its draft was generated is missing from the draft', () => {
  it('is missing when the draft covers its date but does not assign it', () => {
    const state = drafted([otherAssignment]);
    expect(statusOfWeek3Order(state)).toEqual({
      kind: 'missing_from_draft',
      planId: draftPlan(state)?.id,
    });
  });
});

describe('An order in a published week becomes extra work', () => {
  it('is extra work when the approved plan covers its date but does not assign it', () => {
    expect(statusOfWeek3Order(approved([otherAssignment]))).toMatchObject({
      kind: 'extra_work',
    });
  });
});

describe('Orders are listed in the order they were received', () => {
  it('keeps the order of the app state', () => {
    expect(orderStatuses(withOrders).map((entry) => entry.order.id)).toEqual([
      WEEK_3_ORDER.id,
      WEEK_4_ORDER.id,
    ]);
  });
});
