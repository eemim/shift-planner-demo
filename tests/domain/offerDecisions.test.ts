import { describe, expect, it } from 'vitest';
import { isoWeekday, type IsoDate } from '../../src/lib/domain/dates';
import { canOfferExtraWork, offerExtraWork } from '../../src/lib/domain/extraWork';
import { inboxOf } from '../../src/lib/domain/messages';
import {
  approvalWarnings,
  approveOfferRequest,
  rejectOfferRequest,
} from '../../src/lib/domain/offerDecisions';
import { offerRequestById, respondToOfferRequest } from '../../src/lib/domain/offerRequests';
import { orderStatuses } from '../../src/lib/domain/orderStatus';
import {
  approvePlan,
  assignmentsWithStatus,
  currentBalances,
  draftPlan,
  storeDraftPlan,
} from '../../src/lib/domain/plans';
import { createSeedState } from '../../src/lib/domain/seed';
import { reportSick } from '../../src/lib/domain/sickReport';
import type { AppState, Assignment, EmployeeId, Order } from '../../src/lib/domain/types';
import {
  ANNA,
  assign,
  EMPLOYEES,
  JAKE,
  job,
  LEENA,
  PETRI,
  TOMMI,
  VEIKKO,
  weeklyCustomersInEverySlot,
} from './scheduleFixtures';

const BLOCK_1 = { startDate: '2026-10-05', endDate: '2026-10-25' };
const WEDNESDAY = '2026-10-07';
const REQUEST = 'offer-1';

/** Two weekly customers per slot: `cust-<weekday><slot>-1` and `-2`. */
function dayJob(date: IsoDate, slot: 'AM' | 'PM', number: 1 | 2 = 1) {
  return job(date, slot, `cust-${String(isoWeekday(date))}${slot}-${String(number)}`);
}

function fullDay(
  date: IsoDate,
  employeeA: EmployeeId,
  employeeB: EmployeeId,
  number: 1 | 2 = 1,
): Assignment[] {
  return [
    assign(dayJob(date, 'AM', number), employeeA, employeeB),
    assign(dayJob(date, 'PM', number), employeeA, employeeB),
  ];
}

const base: AppState = {
  ...createSeedState(),
  employees: EMPLOYEES,
  customers: weeklyCustomersInEverySlot(2),
  scheduledEvents: [],
  today: WEDNESDAY,
};

function published(state: AppState, assignments: readonly Assignment[]): AppState {
  const drafted = storeDraftPlan(state, BLOCK_1, assignments);
  return approvePlan(drafted, draftPlan(drafted)?.id ?? '');
}

const employee = (employeeId: EmployeeId) => ({ kind: 'employee' as const, employeeId });

// On Wednesday Petri and Tommi clean customers -1, Jake and Veikko customers -2.
// Tommi calls in sick; Leena and Anna are free.
const wednesday = [...fullDay(WEDNESDAY, PETRI, TOMMI), ...fullDay(WEDNESDAY, JAKE, VEIKKO, 2)];
const sick = reportSick(published(base, wednesday), TOMMI);
const leenaAccepted = respondToOfferRequest(sick, REQUEST, LEENA, 'accept');

describe('Approving a sick cover puts the replacement in the sick worker’s place', () => {
  const approved = approveOfferRequest(leenaAccepted, REQUEST);

  it('gives the sick worker’s jobs to the replacement; the partner keeps theirs', () => {
    expect(assignmentsWithStatus(approved, 'approved')).toEqual([
      ...fullDay(WEDNESDAY, PETRI, LEENA),
      ...fullDay(WEDNESDAY, JAKE, VEIKKO, 2),
    ]);
  });

  it('recalculates the balances: the replacement gains the hours, the sick day stays neutral', () => {
    const hoursOf = (state: AppState, employeeId: EmployeeId) =>
      currentBalances(state).find((balance) => balance.employeeId === employeeId)?.projectedHours;

    expect(hoursOf(approved, LEENA)).toBe((hoursOf(leenaAccepted, LEENA) ?? 0) + 8);
    expect(hoursOf(approved, TOMMI)).toBe(hoursOf(leenaAccepted, TOMMI));
  });

  it('closes the request and confirms to the replacement', () => {
    expect(offerRequestById(approved, REQUEST).cascade.status).toBe('approved');
    expect(inboxOf(approved, employee(LEENA))[0]).toEqual(
      expect.objectContaining({ kind: 'acceptance_approved' }),
    );
  });

  it('can only approve volunteers waiting for approval', () => {
    expect(() => approveOfferRequest(sick, REQUEST)).toThrow();
  });
});

describe('Rejecting the volunteers continues the cascade and keeps the plan', () => {
  const rejected = rejectOfferRequest(leenaAccepted, REQUEST);

  it('leaves the published plan as it was', () => {
    expect(rejected.assignments).toEqual(leenaAccepted.assignments);
  });

  it('tells the volunteer and reopens the shift for the rest of the group', () => {
    expect(inboxOf(rejected, employee(LEENA))[0]).toEqual(
      expect.objectContaining({ kind: 'acceptance_rejected' }),
    );
    expect(inboxOf(rejected, employee(ANNA))[0]).toEqual(
      expect.objectContaining({ kind: 'shift_reopened' }),
    );
    expect(offerRequestById(rejected, REQUEST).cascade.status).toBe('offering');
  });
});

describe('The office sees which hard rules an approval would newly break', () => {
  it('reports nothing when the replacement fits', () => {
    expect(approvalWarnings(leenaAccepted, REQUEST)).toEqual([]);
  });

  it('warns when the replacement would exceed their weekly cap, and still lets the office approve', () => {
    // Leena (80%, 4 days a week) already works Mon, Tue, Thu and Fri.
    const leenaWeek = ['2026-10-05', '2026-10-06', '2026-10-08', '2026-10-09'].flatMap((date) =>
      fullDay(date, LEENA, ANNA),
    );
    const busyLeena = respondToOfferRequest(
      reportSick(published(base, [...wednesday, ...leenaWeek]), TOMMI),
      REQUEST,
      LEENA,
      'accept',
    );

    expect(approvalWarnings(busyLeena, REQUEST)).toEqual([
      {
        rule: 'weekly_cap_exceeded',
        employeeId: LEENA,
        weekStart: '2026-10-05',
        workdays: 5,
        cap: 4,
      },
    ]);
    expect(() => approveOfferRequest(busyLeena, REQUEST)).not.toThrow();
  });
});

describe('An order in a published week is offered as extra work', () => {
  const ORDER: Order = {
    id: 'order-1',
    customerId: 'cust-once',
    date: '2026-10-21',
    slot: 'PM',
    orderedAt: '2026-10-06',
  };
  const ORDER_JOB_ID = 'cust-once:2026-10-21:PM';
  const withOrder: AppState = published(
    {
      ...base,
      customers: [
        ...base.customers,
        { id: 'cust-once', name: 'Kokkonen', address: 'osoite_example47', frequency: 'once' },
      ],
      orders: [ORDER],
    },
    wednesday,
  );
  const offered = offerExtraWork(withOrder, ORDER.id);
  const pairAccepted = respondToOfferRequest(
    respondToOfferRequest(offered, REQUEST, ANNA, 'accept'),
    REQUEST,
    JAKE,
    'accept',
  );

  it('opens a request for the order’s cleaning that needs two volunteers', () => {
    const request = offerRequestById(offered, REQUEST);

    expect(request.subject).toEqual({
      kind: 'extra_work',
      date: ORDER.date,
      jobIds: [ORDER_JOB_ID],
      orderId: ORDER.id,
    });
    expect(request.cascade.places).toBe(2);
  });

  it('can be offered only once while the offer runs, and only for published weeks', () => {
    expect(canOfferExtraWork(withOrder, ORDER.id)).toBe(true);
    expect(canOfferExtraWork(offered, ORDER.id)).toBe(false);
    expect(() => offerExtraWork(offered, ORDER.id)).toThrow();
    expect(canOfferExtraWork({ ...withOrder, plans: [], assignments: [] }, ORDER.id)).toBe(false);
  });

  it('adds the volunteer pair to the published plan on approval', () => {
    const approved = approveOfferRequest(pairAccepted, REQUEST);

    const orderAssignment = assignmentsWithStatus(approved, 'approved').find(
      (assignment) => assignment.jobId === ORDER_JOB_ID,
    );

    // The order of the two in a pair carries no meaning.
    expect([orderAssignment?.employeeA, orderAssignment?.employeeB].toSorted()).toEqual(
      [ANNA, JAKE].toSorted(),
    );
    expect(orderStatuses(approved)[0]?.status).toEqual({ kind: 'planned', planStatus: 'approved' });
  });

  it('releases both volunteers on rejection', () => {
    const rejected = rejectOfferRequest(pairAccepted, REQUEST);

    expect(rejected.assignments).toEqual(withOrder.assignments);
    for (const volunteer of [ANNA, JAKE]) {
      expect(inboxOf(rejected, employee(volunteer))[0]).toEqual(
        expect.objectContaining({ kind: 'acceptance_rejected' }),
      );
    }
  });
});
