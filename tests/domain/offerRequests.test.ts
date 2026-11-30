import { describe, expect, it } from 'vitest';
import { appendToEventLog } from '../../src/lib/domain/eventLog';
import { inboxOf } from '../../src/lib/domain/messages';
import {
  jobsOfRequest,
  offerRequestById,
  openOfferRequest,
  openOffersFor,
  partnerFor,
  respondToOfferRequest,
} from '../../src/lib/domain/offerRequests';
import { createSeedState } from '../../src/lib/domain/seed';
import type { AppState, EmployeeId, OfferSubject } from '../../src/lib/domain/types';
import {
  ANNA,
  EMPLOYEES,
  JAKE,
  job,
  LEENA,
  PETRI,
  TOMMI,
  VEIKKO,
  weeklyCustomersInEverySlot,
} from './scheduleFixtures';

const WEDNESDAY = '2026-10-07';
const WEDNESDAY_JOBS = [job(WEDNESDAY, 'AM', 'cust-3AM-1'), job(WEDNESDAY, 'PM', 'cust-3PM-1')];

/** Six workers and no plan: everyone is free, and every balance is behind target. */
const base: AppState = {
  ...createSeedState(),
  employees: EMPLOYEES,
  customers: weeklyCustomersInEverySlot(1),
  absences: [{ employeeId: TOMMI, date: WEDNESDAY, type: 'sick', creditedHours: 8 }],
};

const sickCover: OfferSubject = {
  kind: 'sick_cover',
  date: WEDNESDAY,
  jobIds: WEDNESDAY_JOBS.map((wednesdayJob) => wednesdayJob.id),
  absentEmployeeId: TOMMI,
  partnerId: PETRI,
};

const opened = openOfferRequest(base, sickCover);
const REQUEST = 'offer-1';

const employee = (employeeId: EmployeeId) => ({ kind: 'employee' as const, employeeId });

describe('Opening a request offers the shift to the first priority group', () => {
  it('stores the request with the groups of the workers free that day', () => {
    const request = offerRequestById(opened, REQUEST);

    expect(request.openedAt).toBe(base.today);
    expect(request.subject).toEqual(sickCover);
    expect(request.cascade.places).toBe(1);
    // Tommi is sick; the others have no work, so all are behind target, largest target first.
    expect(request.cascade.groups).toEqual([
      { priority: 'behind_target', employeeIds: [PETRI, JAKE, VEIKKO, LEENA, ANNA] },
    ]);
  });

  it('sends every member of the group an offer message', () => {
    for (const employeeId of [PETRI, JAKE, VEIKKO, LEENA, ANNA]) {
      expect(inboxOf(opened, employee(employeeId))).toEqual([
        expect.objectContaining({ kind: 'shift_offered', requestId: REQUEST, readAt: null }),
      ]);
    }
    expect(inboxOf(opened, employee(TOMMI))).toEqual([]);
  });

  it('logs the notified group', () => {
    expect(opened.eventLog).toEqual([
      {
        id: 'log-1',
        at: base.today,
        kind: 'offer_progress',
        requestId: REQUEST,
        event: {
          kind: 'group_offered',
          groupIndex: 0,
          group: offerRequestById(opened, REQUEST).cascade.groups[0],
        },
      },
    ]);
  });

  it('numbers a second request after the first', () => {
    expect(openOfferRequest(opened, sickCover).offerRequests.map((request) => request.id)).toEqual([
      'offer-1',
      'offer-2',
    ]);
  });

  it('needs two volunteers for extra work', () => {
    const extraWork: OfferSubject = {
      kind: 'extra_work',
      date: WEDNESDAY,
      jobIds: [WEDNESDAY_JOBS[0]?.id ?? ''],
      orderId: 'order-1',
    };

    expect(offerRequestById(openOfferRequest(base, extraWork), REQUEST).cascade.places).toBe(2);
  });
});

describe('Answers move the cascade on and notify the right people', () => {
  const accepted = respondToOfferRequest(opened, REQUEST, LEENA, 'accept');

  it('tells the rest of the group the shift is taken', () => {
    expect(inboxOf(accepted, employee(ANNA))[0]).toEqual(
      expect.objectContaining({ kind: 'shift_taken' }),
    );
    expect(inboxOf(accepted, employee(LEENA))).toHaveLength(1);
  });

  it('asks the office to approve the volunteer', () => {
    expect(inboxOf(accepted, { kind: 'office' })).toEqual([
      expect.objectContaining({ kind: 'awaiting_approval', employeeIds: [LEENA] }),
    ]);
  });

  it('logs every step in order', () => {
    expect(
      accepted.eventLog.map((entry) => entry.kind === 'offer_progress' && entry.event.kind),
    ).toEqual(['group_offered', 'offer_accepted', 'offers_filled', 'awaiting_approval']);
  });

  it('only logs a decline while others are still to answer', () => {
    const declined = respondToOfferRequest(opened, REQUEST, LEENA, 'decline');

    expect(declined.messages).toHaveLength(opened.messages.length);
    expect(declined.eventLog.at(-1)).toEqual(
      expect.objectContaining({ event: { kind: 'offer_declined', employeeId: LEENA } }),
    );
  });

  it('refuses an answer from a worker without an open offer', () => {
    expect(() => respondToOfferRequest(accepted, REQUEST, ANNA, 'accept')).toThrow();
  });
});

describe('A worker sees the offers they can still answer', () => {
  it('lists an offer while it is pending, and not after it is answered or taken', () => {
    const accepted = respondToOfferRequest(opened, REQUEST, LEENA, 'accept');

    expect(openOffersFor(opened, ANNA).map((request) => request.id)).toEqual([REQUEST]);
    expect(openOffersFor(accepted, LEENA)).toEqual([]);
    expect(openOffersFor(accepted, ANNA)).toEqual([]);
    expect(openOffersFor(opened, TOMMI)).toEqual([]);
  });
});

describe('A request knows its jobs and the partner a volunteer works with', () => {
  it('finds the jobs of the request', () => {
    expect(jobsOfRequest(opened, offerRequestById(opened, REQUEST))).toEqual(WEDNESDAY_JOBS);
  });

  it('pairs a sick-cover volunteer with the sick worker’s partner', () => {
    expect(partnerFor(offerRequestById(opened, REQUEST), LEENA)).toBe(PETRI);
  });

  it('pairs an extra-work volunteer with the other accepted volunteer', () => {
    const extraWork: OfferSubject = {
      kind: 'extra_work',
      date: WEDNESDAY,
      jobIds: [WEDNESDAY_JOBS[0]?.id ?? ''],
      orderId: 'order-1',
    };
    const firstAccepted = respondToOfferRequest(
      openOfferRequest(base, extraWork),
      REQUEST,
      ANNA,
      'accept',
    );
    const bothAccepted = respondToOfferRequest(firstAccepted, REQUEST, JAKE, 'accept');

    expect(partnerFor(offerRequestById(firstAccepted, REQUEST), ANNA)).toBeNull();
    expect(partnerFor(offerRequestById(bothAccepted, REQUEST), ANNA)).toBe(JAKE);
  });
});

describe('Log entries and messages are numbered in arrival order', () => {
  it('continues the log numbering after earlier entries', () => {
    const logged = appendToEventLog(opened, [
      {
        at: WEDNESDAY,
        kind: 'order_received',
        order: {
          id: 'order-1',
          customerId: 'cust-1AM-1',
          date: WEDNESDAY,
          slot: 'AM',
          orderedAt: base.today,
        },
      },
    ]);

    expect(logged.eventLog.map((entry) => entry.id)).toEqual(['log-1', 'log-2']);
    expect(opened.messages.map((message) => message.id)).toEqual([
      'msg-1',
      'msg-2',
      'msg-3',
      'msg-4',
      'msg-5',
    ]);
  });
});
