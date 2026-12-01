import { beforeAll, describe, expect, it } from 'vitest';
import { createMilpSolver, type MilpSolver } from '../../src/lib/solver/highsSolver';
import type { PlannedWorkday } from '../../src/lib/solver/planModel';
import { JAKE, PETRI, TOMMI, VEIKKO, EMPLOYEES } from '../domain/scheduleFixtures';
import { WEEK_1 } from '../domain/scheduleFixtures';
import { plannedHours, oneWeekInput, solveWorkdays } from './planFixtures';

// One week, one cleaning per slot: 80 hours of work for four full-time workers.
const FOUR_WORKERS = EMPLOYEES.filter((employee) =>
  [PETRI, JAKE, TOMMI, VEIKKO].includes(employee.id),
);
// Targets that whole 8 h days can meet exactly: 2, 3, 2 and 3 days.
const WHOLE_DAY_TARGETS = { [PETRI]: 16, [JAKE]: 24, [TOMMI]: 16, [VEIKKO]: 24 };

let solver: MilpSolver;

beforeAll(async () => {
  solver = await createMilpSolver();
});

function datesOf(workdays: readonly PlannedWorkday[], employeeId: string): string[] {
  return workdays.filter((workday) => workday.employeeId === employeeId).map((day) => day.date);
}

describe('Balance deviation: planned hours follow each employee’s target', () => {
  it('gives no work to an employee whose target is already met', () => {
    const targets = { [PETRI]: 0, [JAKE]: 80 / 3, [TOMMI]: 80 / 3, [VEIKKO]: 80 / 3 };
    const workdays = solveWorkdays(solver, oneWeekInput(FOUR_WORKERS, targets));

    expect(plannedHours(workdays, PETRI)).toBe(0);
  });

  it('meets targets exactly when whole days allow it', () => {
    const workdays = solveWorkdays(solver, oneWeekInput(FOUR_WORKERS, WHOLE_DAY_TARGETS));

    expect([PETRI, JAKE, TOMMI, VEIKKO].map((id) => plannedHours(workdays, id))).toEqual([
      16, 24, 16, 24,
    ]);
  });
});

describe('Largest deviation: a shortfall is shared instead of left to one employee', () => {
  it('keeps everyone within one workday of each other when work runs short', () => {
    const targets = { [PETRI]: 40, [JAKE]: 40, [TOMMI]: 40, [VEIKKO]: 40 };
    const workdays = solveWorkdays(solver, oneWeekInput(FOUR_WORKERS, targets));
    const hours = [PETRI, JAKE, TOMMI, VEIKKO].map((id) => plannedHours(workdays, id));

    expect(Math.max(...hours) - Math.min(...hours)).toBeLessThanOrEqual(8);
  });
});

describe('Single-cleaning days are avoided', () => {
  it('plans only full days when full days can meet the targets', () => {
    const workdays = solveWorkdays(solver, oneWeekInput(FOUR_WORKERS, WHOLE_DAY_TARGETS));

    expect(workdays.filter((workday) => workday.slots.length === 1)).toEqual([]);
  });
});

describe('Isolated days off are avoided', () => {
  it('never plans work – off – work for anyone', () => {
    const workdays = solveWorkdays(solver, oneWeekInput(FOUR_WORKERS, WHOLE_DAY_TARGETS));
    const isolatedDaysOff = FOUR_WORKERS.flatMap((employee) => {
      const dates = datesOf(workdays, employee.id);
      return WEEK_1.slice(1, 4).filter(
        (date, index) =>
          !dates.includes(date) &&
          dates.includes(WEEK_1[index] ?? '') &&
          dates.includes(WEEK_1[index + 2] ?? ''),
      );
    });

    expect(isolatedDaysOff).toEqual([]);
  });
});
