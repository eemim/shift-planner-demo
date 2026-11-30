import { describe, expect, it } from 'vitest';
import {
  calculateBalances,
  levelingPeriodEnd,
  type EmployeeBalance,
} from '../../src/lib/domain/balance';
import { addDays, type IsoDate } from '../../src/lib/domain/dates';
import type { Absence, EmployeeId } from '../../src/lib/domain/types';
import {
  ANNA,
  assign,
  combine,
  EMPLOYEES,
  fullDays,
  JAKE,
  job,
  LEENA,
  PETRI,
  TOMMI,
  VEIKKO,
  type Schedule,
} from './scheduleFixtures';

// The leveling period runs from Mon 2026-10-05 (week 1) to Sun 2026-11-15 (week 6).
const PERIOD_START = '2026-10-05';

/** The first `count` workdays (Mon, Tue, …) of demo week `week`. */
function workdaysOfWeek(week: number, count: number): IsoDate[] {
  const monday = addDays(PERIOD_START, (week - 1) * 7);
  return Array.from({ length: count }, (_, day) => addDays(monday, day));
}

/** Workdays over the six weeks, `daysPerWeek[i]` of them in week i + 1. */
function periodWorkdays(daysPerWeek: readonly number[]): IsoDate[] {
  return daysPerWeek.flatMap((count, index) => workdaysOfWeek(index + 1, count));
}

interface Situation {
  today?: IsoDate;
  approved?: Schedule;
  draft?: Schedule;
  absences?: Absence[];
}

function balanceOf(employeeId: EmployeeId, situation: Situation): EmployeeBalance {
  const approved = situation.approved ?? { jobs: [], assignments: [] };
  const draft = situation.draft ?? { jobs: [], assignments: [] };
  const balance = calculateBalances({
    periodStart: PERIOD_START,
    today: situation.today ?? PERIOD_START,
    employees: EMPLOYEES,
    jobs: [...approved.jobs, ...draft.jobs],
    approvedAssignments: approved.assignments,
    draftAssignments: draft.assignments,
    absences: situation.absences ?? [],
  }).find((candidate) => candidate.employeeId === employeeId);
  if (!balance) throw new Error(`No balance for ${employeeId}`);
  return balance;
}

describe('The leveling period is 6 weeks', () => {
  it('ends on the Sunday of week 6', () => {
    expect(levelingPeriodEnd(PERIOD_START)).toBe('2026-11-15');
  });
});

describe('Contract targets over the period: 225 h, 180 h and 135 h', () => {
  it('start every balance to date at 0, with the whole target still ahead', () => {
    const targets = [PETRI, LEENA, ANNA].map((employeeId) => balanceOf(employeeId, {}));

    expect(targets.map((balance) => balance.periodTargetHours)).toEqual([225, 180, 135]);
    expect(targets.map((balance) => balance.balanceToDate)).toEqual([0, 0, 0]);
    expect(targets.map((balance) => balance.projectedBalance)).toEqual([-225, -180, -135]);
  });
});

describe('Leveling: whole 8 h days get as close to the target as possible', () => {
  // 100%: 28 days × 8 h = 224 h of 225 h. 80%: 23 days = 184 h of 180 h. 60%: 17 days = 136 h of 135 h.
  const approved = combine(
    fullDays(periodWorkdays([5, 5, 4, 5, 5, 4]), PETRI, JAKE, 'cust-01'),
    fullDays(periodWorkdays([4, 4, 4, 4, 4, 3]), LEENA, VEIKKO, 'cust-02'),
    fullDays(periodWorkdays([3, 3, 3, 3, 3, 2]), ANNA, TOMMI, 'cust-03'),
  );

  it('levels a full-time worker with two 4-day weeks', () => {
    expect(balanceOf(PETRI, { approved })).toMatchObject({
      projectedHours: 224,
      projectedBalance: -1,
    });
  });

  it('levels part-time workers across 3- and 4-day weeks', () => {
    expect(balanceOf(LEENA, { approved }).projectedBalance).toBe(4);
    expect(balanceOf(ANNA, { approved }).projectedBalance).toBe(1);
  });

  it('shows planned and target hours for each week of the period', () => {
    const weeks = balanceOf(PETRI, { approved }).weeks;

    expect(weeks.map((week) => week.weekStart)).toEqual([
      '2026-10-05',
      '2026-10-12',
      '2026-10-19',
      '2026-10-26',
      '2026-11-02',
      '2026-11-09',
    ]);
    expect(weeks.map((week) => week.hours)).toEqual([40, 40, 32, 40, 40, 32]);
    expect(weeks.every((week) => week.targetHours === 37.5)).toBe(true);
  });
});

describe('Balance to date counts the days before today against a prorated target', () => {
  it('compares a worked week with the weekly target', () => {
    const approved = fullDays(periodWorkdays([5, 1]), PETRI, JAKE);
    const balance = balanceOf(PETRI, { today: '2026-10-12', approved });

    expect(balance).toMatchObject({ hoursToDate: 40, balanceToDate: 2.5 });
  });

  it('leaves today’s work out of the balance to date but counts it in the projection', () => {
    const approved = fullDays(['2026-10-12'], PETRI, JAKE);
    const balance = balanceOf(PETRI, { today: '2026-10-12', approved });

    expect(balance).toMatchObject({ hoursToDate: 0, projectedHours: 8 });
  });

  it('prorates the target per workday, so passed days without work fall behind', () => {
    expect(balanceOf(LEENA, { today: '2026-10-07' }).balanceToDate).toBe(-12);
  });
});

describe('Draft plans count in the projection only', () => {
  const draft = fullDays(workdaysOfWeek(1, 5), PETRI, JAKE);

  it('adds a draft to the projected balance', () => {
    expect(balanceOf(PETRI, { draft }).projectedHours).toBe(40);
  });

  it('never counts unapproved work on passed days as worked', () => {
    expect(balanceOf(PETRI, { today: '2026-10-12', draft })).toMatchObject({
      hoursToDate: 0,
      projectedHours: 0,
    });
  });
});

describe('Sick days are credited with the scheduled hours', () => {
  const monday = '2026-10-05';
  const sickTommi: Absence = { employeeId: TOMMI, date: monday, type: 'sick', creditedHours: 8 };

  it('keeps the sick worker’s balance as planned once a replacement has taken over', () => {
    const replaced = fullDays([monday], VEIKKO, JAKE);
    const situation = { today: '2026-10-06', approved: replaced, absences: [sickTommi] };

    expect(balanceOf(TOMMI, situation).hoursToDate).toBe(8);
    expect(balanceOf(VEIKKO, situation).hoursToDate).toBe(8);
  });

  it('does not count the sick day twice while the worker is still in the plan', () => {
    const notYetReplaced = fullDays([monday], TOMMI, JAKE);
    const situation = { today: '2026-10-06', approved: notYetReplaced, absences: [sickTommi] };

    expect(balanceOf(TOMMI, situation).hoursToDate).toBe(8);
  });
});

describe('Hours come from cleanings', () => {
  it('counts a single-cleaning day as 4 h', () => {
    const morning = job('2026-10-05', 'AM');
    const approved = { jobs: [morning], assignments: [assign(morning, PETRI, JAKE)] };

    expect(balanceOf(PETRI, { approved }).projectedHours).toBe(4);
  });

  it('ignores work after the leveling period', () => {
    const approved = fullDays(workdaysOfWeek(7, 5), PETRI, JAKE);

    expect(balanceOf(PETRI, { approved }).projectedHours).toBe(0);
  });
});
