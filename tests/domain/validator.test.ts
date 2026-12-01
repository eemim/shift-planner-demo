import { describe, expect, it } from 'vitest';
import type { Absence } from '../../src/lib/domain/types';
import { validateSchedule, type ScheduleToValidate } from '../../src/lib/domain/validator';
import {
  ANNA,
  assign,
  combine,
  EMPLOYEES,
  fullDays,
  JAKE,
  job,
  LEENA,
  MON,
  PETRI,
  TOMMI,
  type Schedule,
  VEIKKO,
  WEEK_1,
} from './scheduleFixtures';

function violationsOf(schedule: Schedule, absences: Absence[] = []) {
  const input: ScheduleToValidate = { employees: EMPLOYEES, ...schedule, absences };
  return validateSchedule(input);
}

describe('A valid schedule', () => {
  it('has no violations', () => {
    const schedule = combine(
      fullDays(WEEK_1, PETRI, JAKE),
      fullDays(WEEK_1.slice(0, 3), ANNA, LEENA, 'cust-02'),
    );

    expect(violationsOf(schedule)).toEqual([]);
  });
});

describe('Every job gets exactly one pair', () => {
  const morning = job(MON, 'AM');

  it('reports a job without a pair', () => {
    expect(violationsOf({ jobs: [morning], assignments: [] })).toEqual([
      { rule: 'job_unassigned', jobId: morning.id },
    ]);
  });

  it('reports a job given to two pairs', () => {
    const schedule = {
      jobs: [morning],
      assignments: [assign(morning, PETRI, JAKE), assign(morning, TOMMI, VEIKKO)],
    };

    expect(violationsOf(schedule)).toEqual([{ rule: 'job_assigned_twice', jobId: morning.id }]);
  });

  it('reports an assignment to a job outside the schedule', () => {
    const schedule = { jobs: [], assignments: [assign(morning, PETRI, JAKE)] };

    expect(violationsOf(schedule)).toEqual([{ rule: 'unknown_job', jobId: morning.id }]);
  });
});

describe('A pair is two different known workers', () => {
  const morning = job(MON, 'AM');

  it('reports the same worker on both places', () => {
    const schedule = { jobs: [morning], assignments: [assign(morning, PETRI, PETRI)] };

    expect(violationsOf(schedule)).toEqual([
      { rule: 'same_worker_twice', jobId: morning.id, employeeId: PETRI },
    ]);
  });

  it('reports a worker who is not an employee', () => {
    const schedule = { jobs: [morning], assignments: [assign(morning, PETRI, 'emp-99')] };

    expect(violationsOf(schedule)).toEqual([
      { rule: 'unknown_worker', jobId: morning.id, employeeId: 'emp-99' },
    ]);
  });
});

describe('A worker does at most one job per slot', () => {
  it('reports both workers when a pair has two jobs in the same slot', () => {
    const first = job(MON, 'AM', 'cust-01');
    const second = job(MON, 'AM', 'cust-02');
    const schedule = {
      jobs: [first, second],
      assignments: [assign(first, PETRI, JAKE), assign(second, PETRI, JAKE)],
    };

    expect(violationsOf(schedule)).toEqual([
      { rule: 'worker_double_booked', employeeId: PETRI, date: MON, slot: 'AM' },
      { rule: 'worker_double_booked', employeeId: JAKE, date: MON, slot: 'AM' },
    ]);
  });
});

describe('A pair stays together for the whole day', () => {
  it('reports a worker with a different partner in the afternoon', () => {
    const morning = job(MON, 'AM');
    const afternoon = job(MON, 'PM');
    const schedule = {
      jobs: [morning, afternoon],
      assignments: [assign(morning, PETRI, JAKE), assign(afternoon, PETRI, LEENA)],
    };

    expect(violationsOf(schedule)).toEqual([{ rule: 'pair_split', employeeId: PETRI, date: MON }]);
  });
});

describe('An absent worker is not scheduled', () => {
  it('reports a sick worker who still has jobs that day', () => {
    const sickTommi: Absence = { employeeId: TOMMI, date: MON, type: 'sick', creditedHours: 8 };

    expect(violationsOf(fullDays([MON], TOMMI, VEIKKO), [sickTommi])).toEqual([
      { rule: 'absent_worker_assigned', employeeId: TOMMI, date: MON },
    ]);
  });
});

describe('Weekly workday cap per contract (100% → 5, 80% → 4, 60% → 3)', () => {
  it('allows each contract to work up to its cap', () => {
    const schedule = combine(
      fullDays(WEEK_1, PETRI, JAKE),
      fullDays(WEEK_1.slice(0, 3), ANNA, LEENA, 'cust-02'),
      fullDays(WEEK_1.slice(3, 4), LEENA, VEIKKO, 'cust-02'),
    );

    expect(violationsOf(schedule)).toEqual([]);
  });

  it('reports a 60% worker on a fourth day in the same week', () => {
    const schedule = fullDays(WEEK_1.slice(0, 4), ANNA, PETRI);

    expect(violationsOf(schedule)).toEqual([
      { rule: 'weekly_cap_exceeded', employeeId: ANNA, weekStart: MON, workdays: 4, cap: 3 },
    ]);
  });

  it('reports an 80% worker on a fifth day in the same week', () => {
    expect(violationsOf(fullDays(WEEK_1, LEENA, PETRI))).toEqual([
      { rule: 'weekly_cap_exceeded', employeeId: LEENA, weekStart: MON, workdays: 5, cap: 4 },
    ]);
  });

  it('counts workdays per ISO week, not over any run of days', () => {
    const thursdayToTuesday = ['2026-10-08', '2026-10-09', '2026-10-12', '2026-10-13'];

    expect(violationsOf(fullDays(thursdayToTuesday, ANNA, PETRI))).toEqual([]);
  });

  it('counts a single-cleaning day as a workday', () => {
    const thursdayMorning = job('2026-10-08', 'AM');
    const schedule = combine(fullDays(WEEK_1.slice(0, 3), ANNA, PETRI), {
      jobs: [thursdayMorning],
      assignments: [assign(thursdayMorning, ANNA, PETRI)],
    });

    expect(violationsOf(schedule)).toEqual([
      { rule: 'weekly_cap_exceeded', employeeId: ANNA, weekStart: MON, workdays: 4, cap: 3 },
    ]);
  });
});

describe('The validator reports every violation at once', () => {
  it('lists problems of different rules together', () => {
    const morning = job(MON, 'AM');
    const afternoon = job(MON, 'PM');
    const sickTommi: Absence = { employeeId: TOMMI, date: MON, type: 'sick', creditedHours: 4 };
    const schedule = { jobs: [morning, afternoon], assignments: [assign(morning, TOMMI, VEIKKO)] };

    expect(violationsOf(schedule, [sickTommi])).toEqual([
      { rule: 'job_unassigned', jobId: afternoon.id },
      { rule: 'absent_worker_assigned', employeeId: TOMMI, date: MON },
    ]);
  });
});
