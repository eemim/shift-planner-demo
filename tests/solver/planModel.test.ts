import { beforeAll, describe, expect, it } from 'vitest';
import { CONTRACTS } from '../../src/lib/domain/constants';
import { mondayOf } from '../../src/lib/domain/dates';
import { buildPlanInput, type PlanningState } from '../../src/lib/domain/planInput';
import type { Absence } from '../../src/lib/domain/types';
import { createMilpSolver, type MilpSolver } from '../../src/lib/solver/highsSolver';
import { toLpText } from '../../src/lib/solver/linearModel';
import { SOLVER_OPTIONS } from '../../src/lib/solver/solvePlan';
import { buildPlanModel, type PlannedWorkday } from '../../src/lib/solver/planModel';
import { EMPLOYEES, TOMMI, weeklyCustomersInEverySlot } from '../domain/scheduleFixtures';
import { solveWorkdays } from './planFixtures';

// Six seed employees (four 100%, one 80%, one 60%) can work 27 days a week together.
// Two cleanings per slot need four workers a day (20 worker-days a week); three per slot
// would need 30 worker-days, more than the weekly caps allow.
const BLOCK_START = '2026-10-05';
const SICK_DAYS = ['2026-10-12', '2026-10-13', '2026-10-14'];

let solver: MilpSolver;
let workdays: PlannedWorkday[];

function planningState(customersPerSlot: number, absences: Absence[] = []): PlanningState {
  return {
    periodStart: BLOCK_START,
    employees: EMPLOYEES,
    customers: weeklyCustomersInEverySlot(customersPerSlot),
    orders: [],
    approvedAssignments: [],
    absences,
  };
}

beforeAll(async () => {
  solver = await createMilpSolver();
  const sickTommi = SICK_DAYS.map((date): Absence => ({
    employeeId: TOMMI,
    date,
    type: 'sick',
    creditedHours: 0,
  }));
  workdays = solveWorkdays(solver, buildPlanInput(planningState(2, sickTommi), BLOCK_START));
});

function workdaysOn(date: string): PlannedWorkday[] {
  return workdays.filter((workday) => workday.date === date);
}

const blockDates = (): string[] => [...new Set(workdays.map((workday) => workday.date))];

describe('Every cleaning gets a pair: two workers per cleaning in each slot', () => {
  it('plans exactly four workers in every slot of the 15 days', () => {
    const workersPerSlot = blockDates().flatMap((date) =>
      (['AM', 'PM'] as const).map(
        (slot) => workdaysOn(date).filter((workday) => workday.slots.includes(slot)).length,
      ),
    );

    expect(workersPerSlot).toHaveLength(30);
    expect(workersPerSlot.every((count) => count === 4)).toBe(true);
  });
});

describe('Full-day workers can be paired', () => {
  it('plans an even number of full-day workers every day', () => {
    const fullDayWorkers = blockDates().map(
      (date) => workdaysOn(date).filter((workday) => workday.slots.length === 2).length,
    );

    expect(fullDayWorkers.every((count) => count % 2 === 0)).toBe(true);
  });
});

describe('Weekly workday cap per contract', () => {
  it('never plans anyone over their cap', () => {
    const workdaysPerWeek = Map.groupBy(
      workdays,
      (workday) => `${workday.employeeId}|${mondayOf(workday.date)}`,
    );

    for (const [key, weekWorkdays] of workdaysPerWeek) {
      const employee = EMPLOYEES.find((candidate) => key.startsWith(candidate.id));
      expect(weekWorkdays.length).toBeLessThanOrEqual(
        employee ? CONTRACTS[employee.contractPct].maxWorkdaysPerWeek : 0,
      );
    }
  });

  it('makes the plan infeasible when the cleanings need more workdays than allowed', () => {
    const input = buildPlanInput(planningState(3), BLOCK_START);
    const result = solver.solve(toLpText(buildPlanModel(input).model), SOLVER_OPTIONS);

    expect(result.kind).toBe('infeasible');
  });
});

describe('Absences fix works = 0', () => {
  it('never plans a sick worker on a sick day', () => {
    const tommiDates = workdays
      .filter((workday) => workday.employeeId === TOMMI)
      .map((workday) => workday.date);

    expect(tommiDates.filter((date) => SICK_DAYS.includes(date))).toEqual([]);
  });
});
