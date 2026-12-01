import { describe, expect, it } from 'vitest';
import { storeDraftPlan } from '../../src/lib/domain/plans';
import { createSeedState } from '../../src/lib/domain/seed';
import { coverRequestsOf, reportSick, sickReportsOn } from '../../src/lib/domain/sickReport';
import type { AppState, Assignment } from '../../src/lib/domain/types';
import {
  ANNA,
  assign,
  BLOCK_1,
  EMPLOYEES,
  FRI,
  JAKE,
  LEENA,
  PETRI,
  THU,
  TOMMI,
  VEIKKO,
  WED,
  weeklyCustomersInEverySlot,
  weeklyFullDay,
  weeklyJob,
  withPublishedBlock,
} from './scheduleFixtures';

const base: AppState = {
  ...createSeedState(),
  employees: EMPLOYEES,
  customers: weeklyCustomersInEverySlot(1),
};

function withApprovedBlock(assignments: readonly Assignment[]): AppState {
  return { ...withPublishedBlock(base, assignments), today: WED };
}

// Tommi works with Petri on Wednesday and Thursday; Friday is his day off.
const published = withApprovedBlock([
  ...weeklyFullDay(WED, PETRI, TOMMI),
  ...weeklyFullDay(THU, PETRI, TOMMI),
]);
const reported = reportSick(published, TOMMI);

describe('A sick report covers the next three workdays from today', () => {
  it('records an absence on each of the three days', () => {
    expect(reported.absences.map((absence) => absence.date)).toEqual([WED, THU, FRI]);
  });

  it('skips the weekend', () => {
    const fridayReport = reportSick({ ...published, today: FRI }, TOMMI);

    expect(fridayReport.absences.map((absence) => absence.date)).toEqual([
      FRI,
      '2026-10-12',
      '2026-10-13',
    ]);
  });

  it('logs the report before the offers it causes', () => {
    expect(reported.eventLog[0]).toEqual({
      id: 'log-1',
      at: WED,
      kind: 'sick_reported',
      employeeId: TOMMI,
      dates: [WED, THU, FRI],
    });
    expect(reported.eventLog.slice(1).every((entry) => entry.kind === 'offer_progress')).toBe(true);
  });

  it('leaves days already reported as they are', () => {
    expect(reportSick(reported, TOMMI)).toBe(reported);
  });
});

describe('A sick day is credited with the published hours', () => {
  it('credits a full day with 8 h and a day off with 0 h', () => {
    expect(reported.absences.map((absence) => absence.creditedHours)).toEqual([8, 8, 0]);
  });

  it('credits a single-cleaning day with 4 h', () => {
    const singleCleaning = withApprovedBlock([assign(weeklyJob(WED, 'AM'), PETRI, TOMMI)]);

    expect(reportSick(singleCleaning, TOMMI).absences[0]?.creditedHours).toBe(4);
  });

  it('credits nothing for work that is only in a draft', () => {
    const drafted = storeDraftPlan(
      { ...base, today: WED },
      BLOCK_1,
      weeklyFullDay(WED, PETRI, TOMMI),
    );
    const state = reportSick(drafted, TOMMI);

    expect(state.absences[0]?.creditedHours).toBe(0);
    expect(state.offerRequests).toEqual([]);
  });
});

describe('Each day with published work opens one cover request', () => {
  it('opens a request for the workdays only, not the day off', () => {
    expect(reported.offerRequests.map((request) => request.subject)).toEqual([
      {
        kind: 'sick_cover',
        date: WED,
        jobIds: weeklyFullDay(WED, PETRI, TOMMI).map((assignment) => assignment.jobId),
        absentEmployeeId: TOMMI,
      },
      {
        kind: 'sick_cover',
        date: THU,
        jobIds: weeklyFullDay(THU, PETRI, TOMMI).map((assignment) => assignment.jobId),
        absentEmployeeId: TOMMI,
      },
    ]);
  });

  it('needs one replacement, because the partner keeps the jobs', () => {
    expect(reported.offerRequests.map((request) => request.cascade.places)).toEqual([1, 1]);
  });

  it('offers the shift to neither the sick worker nor the partner', () => {
    const candidates = reported.offerRequests[0]?.cascade.groups.flatMap(
      (group) => group.employeeIds,
    );

    expect(candidates?.toSorted()).toEqual([JAKE, VEIKKO, LEENA, ANNA].toSorted());
  });

  it('refuses an unknown worker', () => {
    expect(() => reportSick(published, 'emp-99')).toThrow();
  });
});

describe('The office is told about a sick call on the day it is made', () => {
  it('finds the day’s sick calls and the cover requests each one opened', () => {
    const [report] = sickReportsOn(reported, WED);
    if (!report) throw new Error('No sick call on Wednesday');

    expect(report.employeeId).toBe(TOMMI);
    expect(coverRequestsOf(reported, report).map((request) => request.subject.date)).toEqual([
      WED,
      THU,
    ]);
    expect(sickReportsOn(reported, THU)).toEqual([]);
  });
});
