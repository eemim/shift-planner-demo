import { describe, expect, it } from 'vitest';
import { offerExtraWork } from '../../src/lib/domain/extraWork';
import { officeTasks, type OfficeTask } from '../../src/lib/domain/officeTasks';
import { offerRequestById, respondToOfferRequest } from '../../src/lib/domain/offerRequests';
import { draftPlan, storeDraftPlan } from '../../src/lib/domain/plans';
import { createSeedState } from '../../src/lib/domain/seed';
import { reportSick } from '../../src/lib/domain/sickReport';
import type { AppState, Order } from '../../src/lib/domain/types';
import {
  BLOCK_1,
  EMPLOYEES,
  PETRI,
  TOMMI,
  weeklyCustomersInEverySlot,
  weeklyFullDay,
  withPublishedBlock,
} from './scheduleFixtures';

const WEDNESDAY_WEEK_1 = '2026-10-07';
const THURSDAY_WEEK_1 = '2026-10-08';
const FRIDAY_WEEK_1 = '2026-10-09';
const WEDNESDAY_WEEK_2 = '2026-10-14';
const THURSDAY_WEEK_2 = '2026-10-15';
const REQUEST = 'offer-1';

const seed = createSeedState();
// The two scripted orders: Kokkonen in week 3 (block 1) and Lindroos in week 4 (block 2).
const [WEEK_3_ORDER, WEEK_4_ORDER] = seed.scheduledEvents.flatMap((event) =>
  event.kind === 'incoming_order' ? [event.order] : [],
) as [Order, Order];

const base: AppState = {
  ...seed,
  employees: EMPLOYEES,
  customers: weeklyCustomersInEverySlot(1),
  scheduledEvents: [],
};

/** Block 1 approved; on Wednesday and Thursday of week 1 Tommi works with Petri. */
const published = withPublishedBlock(base, [
  ...weeklyFullDay(WEDNESDAY_WEEK_1, PETRI, TOMMI),
  ...weeklyFullDay(THURSDAY_WEEK_1, PETRI, TOMMI),
]);

function on(state: AppState, today: string): AppState {
  return { ...state, today };
}

function kindsOf(state: AppState): OfficeTask['kind'][] {
  return officeTasks(state).map((task) => task.kind);
}

/** Every pending offer of the request's current group answers, until the cascade moves on. */
function answerCurrentGroup(state: AppState, response: 'accept' | 'decline'): AppState {
  const { cascade } = offerRequestById(state, REQUEST);
  const group = cascade.groups[cascade.currentGroupIndex];
  return (group?.employeeIds ?? []).reduce((current, employeeId) => {
    const { cascade: now } = offerRequestById(current, REQUEST);
    const offer = now.offers.find((candidate) => candidate.employeeId === employeeId);
    if (now.status !== 'offering' || offer?.status !== 'pending') return current;
    return respondToOfferRequest(current, REQUEST, employeeId, response);
  }, state);
}

function declineEveryGroup(state: AppState): AppState {
  let current = state;
  while (offerRequestById(current, REQUEST).cascade.status === 'offering') {
    current = answerCurrentGroup(current, 'decline');
  }
  return current;
}

describe('The office plans the first block, and the next one once the reminder is due', () => {
  it('asks for the first block before any plan exists', () => {
    expect(officeTasks(base)).toEqual([
      {
        kind: 'plan_next_block',
        startDate: BLOCK_1.startDate,
        endDate: BLOCK_1.endDate,
        firstBlock: true,
      },
    ]);
  });

  it('has nothing to plan while the published block runs and no reminder is due', () => {
    expect(kindsOf(on(published, WEDNESDAY_WEEK_2))).toEqual([]);
  });

  it('asks for the next block from Thursday of the block’s second week', () => {
    expect(officeTasks(on(published, THURSDAY_WEEK_2))).toEqual([
      {
        kind: 'plan_next_block',
        startDate: '2026-10-26',
        endDate: '2026-11-15',
        firstBlock: false,
      },
    ]);
  });
});

describe('A draft waits for the office’s approval', () => {
  const drafted = storeDraftPlan(base, BLOCK_1, []);

  it('asks to approve the draft instead of planning a block', () => {
    expect(officeTasks(drafted)).toEqual([
      { kind: 'approve_draft', plan: draftPlan(drafted), ordersMissing: [] },
    ]);
  });

  it('lists the orders that arrived after the draft was generated', () => {
    const withOrders = { ...drafted, orders: [WEEK_3_ORDER, WEEK_4_ORDER] };
    expect(officeTasks(withOrders)).toContainEqual({
      kind: 'approve_draft',
      plan: draftPlan(drafted),
      ordersMissing: [WEEK_3_ORDER],
    });
  });
});

describe('An order in a published week is offered as extra work', () => {
  const withOrder = on({ ...published, orders: [WEEK_3_ORDER] }, WEEK_3_ORDER.orderedAt);

  it('asks to offer the order', () => {
    expect(officeTasks(withOrder)).toEqual([
      { kind: 'offer_extra_work', order: WEEK_3_ORDER, lastVolunteers: [] },
    ]);
  });

  it('stops asking once the offer is out', () => {
    expect(kindsOf(offerExtraWork(withOrder, WEEK_3_ORDER.id))).toEqual(['offer_running']);
  });

  it('asks again when nobody took it', () => {
    const unfilled = declineEveryGroup(offerExtraWork(withOrder, WEEK_3_ORDER.id));
    expect(kindsOf(unfilled)).toEqual(['offer_extra_work']);
  });

  it('names who accepted the last offer when one volunteer was not enough', () => {
    const offered = offerExtraWork(withOrder, WEEK_3_ORDER.id);
    const [first] = offerRequestById(offered, REQUEST).cascade.offers;
    if (!first) throw new Error('Nobody was offered the order');
    const unfilled = declineEveryGroup(
      respondToOfferRequest(offered, REQUEST, first.employeeId, 'accept'),
    );

    expect(officeTasks(unfilled)).toEqual([
      { kind: 'offer_extra_work', order: WEEK_3_ORDER, lastVolunteers: [first.employeeId] },
    ]);
  });
});

describe('An order for an unplanned week is news on the day it arrives', () => {
  const withOrder = { ...published, orders: [WEEK_4_ORDER] };

  it('shows the order received today', () => {
    expect(officeTasks(on(withOrder, WEEK_4_ORDER.orderedAt))).toEqual([
      { kind: 'new_order', order: WEEK_4_ORDER },
    ]);
  });

  it('drops it the next day, because the next schedule includes it anyway', () => {
    expect(kindsOf(on(withOrder, FRIDAY_WEEK_1))).toEqual([]);
  });
});

describe('A sick call is news on the day it is made', () => {
  const reported = reportSick(on(published, WEDNESDAY_WEEK_1), TOMMI);

  it('shows the sick call first, then its running cover offers', () => {
    expect(kindsOf(reported)).toEqual(['sick_call', 'offer_running', 'offer_running']);
  });

  it('drops the sick call the next day while the covers keep running', () => {
    expect(kindsOf(on(reported, THURSDAY_WEEK_1))).toEqual(['offer_running', 'offer_running']);
  });
});

describe('Accepted offers wait for the office’s decision', () => {
  it('asks the office to approve as soon as a volunteer accepts', () => {
    const reported = on(reportSick(on(published, WEDNESDAY_WEEK_1), TOMMI), THURSDAY_WEEK_1);
    const accepted = answerCurrentGroup(reported, 'accept');
    expect(kindsOf(accepted)).toEqual(['offer_awaiting_approval', 'offer_running']);
  });
});

describe('An unfilled sick cover stays a task until its day has passed', () => {
  const unfilled = declineEveryGroup(reportSick(on(published, WEDNESDAY_WEEK_1), TOMMI));

  it('asks the office to cover the day by hand', () => {
    expect(kindsOf(on(unfilled, WEDNESDAY_WEEK_1))).toContain('cover_unfilled');
  });

  it('drops the task once the day is over', () => {
    expect(kindsOf(on(unfilled, THURSDAY_WEEK_1))).not.toContain('cover_unfilled');
  });
});

describe('Tasks come most urgent first', () => {
  it('puts approvals before the schedule, orders and running offers', () => {
    const reported = reportSick(on(published, WEDNESDAY_WEEK_1), TOMMI);
    const state = on(
      { ...answerCurrentGroup(reported, 'accept'), orders: [WEEK_3_ORDER, WEEK_4_ORDER] },
      THURSDAY_WEEK_2,
    );
    expect(kindsOf(state)).toEqual([
      'offer_awaiting_approval',
      'plan_next_block',
      'offer_extra_work',
      'offer_running',
    ]);
  });
});
