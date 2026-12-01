import { describe, expect, it } from 'vitest';
import { appendToEventLog } from '../../src/lib/domain/eventLog';
import {
  jobsOfRequest,
  offerRequestById,
  openOfferRequest,
  respondToOfferRequest,
} from '../../src/lib/domain/offerRequests';
import { createSeedState } from '../../src/lib/domain/seed';
import type { AppState, OfferSubject } from '../../src/lib/domain/types';
import {
  ANNA,
  assign,
  EMPLOYEES,
  JAKE,
  LEENA,
  PETRI,
  TOMMI,
  VEIKKO,
  weeklyCustomersInEverySlot,
  weeklyJob,
  withPublishedBlock,
} from './scheduleFixtures';

const WEDNESDAY = '2026-10-07';
const WEDNESDAY_JOBS = [weeklyJob(WEDNESDAY, 'AM'), weeklyJob(WEDNESDAY, 'PM')];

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

  it('offers the shift to every member of the group at once', () => {
    expect(offerRequestById(opened, REQUEST).cascade.offers).toEqual(
      [PETRI, JAKE, VEIKKO, LEENA, ANNA].map((employeeId) => ({
        employeeId,
        groupIndex: 0,
        status: 'pending',
      })),
    );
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

  it('offers extra work first to workers who are free only in its slot', () => {
    const morningJob = weeklyJob(WEDNESDAY, 'AM');
    const withAfternoonPair = withPublishedBlock(base, [
      assign(weeklyJob(WEDNESDAY, 'PM'), PETRI, JAKE),
    ]);
    const extraWork: OfferSubject = {
      kind: 'extra_work',
      date: WEDNESDAY,
      jobIds: [morningJob.id],
      orderId: 'order-1',
    };
    const request = offerRequestById(openOfferRequest(withAfternoonPair, extraWork), REQUEST);

    expect(request.cascade.groups[0]).toEqual({ priority: 'same_day', employeeIds: [PETRI, JAKE] });
  });
});

describe('Answers move the cascade on', () => {
  const accepted = respondToOfferRequest(opened, REQUEST, LEENA, 'accept');

  it('closes the rest of the group’s offers as taken', () => {
    const { offers } = offerRequestById(accepted, REQUEST).cascade;
    expect(offers.find((offer) => offer.employeeId === LEENA)?.status).toBe('accepted');
    expect(offers.find((offer) => offer.employeeId === ANNA)?.status).toBe('filled');
  });

  it('waits for the office to approve the volunteer', () => {
    expect(offerRequestById(accepted, REQUEST).cascade.status).toBe('awaiting_approval');
  });

  it('logs every step in order', () => {
    expect(
      accepted.eventLog.map((entry) => entry.kind === 'offer_progress' && entry.event.kind),
    ).toEqual(['group_offered', 'offer_accepted', 'offers_filled', 'awaiting_approval']);
  });

  it('only logs a decline while others are still to answer', () => {
    const declined = respondToOfferRequest(opened, REQUEST, LEENA, 'decline');

    expect(declined.eventLog.at(-1)).toEqual(
      expect.objectContaining({ event: { kind: 'offer_declined', employeeId: LEENA } }),
    );
  });

  it('refuses an answer from a worker without an open offer', () => {
    expect(() => respondToOfferRequest(accepted, REQUEST, ANNA, 'accept')).toThrow();
  });
});

describe('A request knows its jobs', () => {
  it('finds the jobs of the request', () => {
    expect(jobsOfRequest(opened, offerRequestById(opened, REQUEST))).toEqual(WEDNESDAY_JOBS);
  });
});

describe('Log entries are numbered in arrival order', () => {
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
  });
});
