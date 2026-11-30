import { describe, expect, it } from 'vitest';
import { isoWeekday } from '../../src/lib/domain/dates';
import { approvePlan, draftPlan, storeDraftPlan } from '../../src/lib/domain/plans';
import { createSeedState } from '../../src/lib/domain/seed';
import { coverRequestsOf, reportSick, sickReportsOn } from '../../src/lib/domain/sickReport';
import type { AppState, Assignment, EmployeeId } from '../../src/lib/domain/types';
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
const THURSDAY = '2026-10-08';
const FRIDAY = '2026-10-09';

/** Weekly customer `cust-<weekday><slot>-1` is cleaned in every slot of the week. */
function dayJob(date: string, slot: 'AM' | 'PM') {
  const weekday = isoWeekday(date);
  return job(date, slot, `cust-${String(weekday)}${slot}-1`);
}

function fullDay(date: string, employeeA: EmployeeId, employeeB: EmployeeId): Assignment[] {
  return [
    assign(dayJob(date, 'AM'), employeeA, employeeB),
    assign(dayJob(date, 'PM'), employeeA, employeeB),
  ];
}

const base: AppState = {
  ...createSeedState(),
  employees: EMPLOYEES,
  customers: weeklyCustomersInEverySlot(1),
};

function withApprovedBlock(assignments: readonly Assignment[], today = WEDNESDAY): AppState {
  const drafted = storeDraftPlan(base, BLOCK_1, assignments);
  return { ...approvePlan(drafted, draftPlan(drafted)?.id ?? ''), today };
}

// Tommi works with Petri on Wednesday and Thursday; Friday is his day off.
const published = withApprovedBlock([
  ...fullDay(WEDNESDAY, PETRI, TOMMI),
  ...fullDay(THURSDAY, PETRI, TOMMI),
]);
const reported = reportSick(published, TOMMI);

describe('A sick report covers the next three workdays from today', () => {
  it('records an absence on each of the three days', () => {
    expect(reported.absences.map((absence) => absence.date)).toEqual([WEDNESDAY, THURSDAY, FRIDAY]);
  });

  it('skips the weekend', () => {
    const fridayReport = reportSick({ ...published, today: FRIDAY }, TOMMI);

    expect(fridayReport.absences.map((absence) => absence.date)).toEqual([
      FRIDAY,
      '2026-10-12',
      '2026-10-13',
    ]);
  });

  it('logs the report before the offers it causes', () => {
    expect(reported.eventLog[0]).toEqual({
      id: 'log-1',
      at: WEDNESDAY,
      kind: 'sick_reported',
      employeeId: TOMMI,
      dates: [WEDNESDAY, THURSDAY, FRIDAY],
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
    const singleCleaning = withApprovedBlock([assign(dayJob(WEDNESDAY, 'AM'), PETRI, TOMMI)]);

    expect(reportSick(singleCleaning, TOMMI).absences[0]?.creditedHours).toBe(4);
  });

  it('credits nothing for work that is only in a draft', () => {
    const drafted = storeDraftPlan(
      { ...base, today: WEDNESDAY },
      BLOCK_1,
      fullDay(WEDNESDAY, PETRI, TOMMI),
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
        date: WEDNESDAY,
        jobIds: fullDay(WEDNESDAY, PETRI, TOMMI).map((assignment) => assignment.jobId),
        absentEmployeeId: TOMMI,
        partnerId: PETRI,
      },
      {
        kind: 'sick_cover',
        date: THURSDAY,
        jobIds: fullDay(THURSDAY, PETRI, TOMMI).map((assignment) => assignment.jobId),
        absentEmployeeId: TOMMI,
        partnerId: PETRI,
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
    const [report] = sickReportsOn(reported, WEDNESDAY);
    if (!report) throw new Error('No sick call on Wednesday');

    expect(report.employeeId).toBe(TOMMI);
    expect(coverRequestsOf(reported, report).map((request) => request.subject.date)).toEqual([
      WEDNESDAY,
      THURSDAY,
    ]);
    expect(sickReportsOn(reported, THURSDAY)).toEqual([]);
  });
});
