import { beforeAll, describe, expect, it } from 'vitest';
import { buildPlanInput, type PlanInput, type PlanningState } from '../../src/lib/domain/planInput';
import type { Absence } from '../../src/lib/domain/types';
import { validateSchedule } from '../../src/lib/domain/validator';
import { createMilpSolver, type MilpSolver } from '../../src/lib/solver/highsSolver';
import { toLpText } from '../../src/lib/solver/linearModel';
import { buildPlanModel, decodeAssignments } from '../../src/lib/solver/planModel';
import { EMPLOYEES, TOMMI, weeklyCustomersInEverySlot } from '../domain/scheduleFixtures';

// Six seed employees (four 100%, one 80%, one 60%) can work 27 days a week together.
// Two cleanings per slot need two pairs a day (20 worker-days a week); three per slot
// would need 30 worker-days, more than the weekly caps allow.
const BLOCK_START = '2026-10-05';

let solver: MilpSolver;

beforeAll(async () => {
  solver = await createMilpSolver();
});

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

function solvePlan(input: PlanInput) {
  const planModel = buildPlanModel(input);
  const result = solver.solve(toLpText(planModel.model), { timeLimitSeconds: 10 });
  if (result.kind !== 'solved') return result;
  return { ...result, assignments: decodeAssignments(planModel, result.variableValues) };
}

function violationsOf(input: PlanInput, assignments: ReturnType<typeof decodeAssignments>) {
  return validateSchedule({
    employees: input.employees,
    jobs: input.jobs,
    assignments,
    absences: input.absences,
  });
}

describe('The model respects every hard constraint', () => {
  it('gives every job one pair, and the validator finds no violations', () => {
    const input = buildPlanInput(planningState(2), BLOCK_START);
    const result = solvePlan(input);
    if (result.kind !== 'solved') throw new Error(`Expected a plan, got ${result.kind}`);

    expect(result.assignments).toHaveLength(input.jobs.length);
    expect(violationsOf(input, result.assignments)).toEqual([]);
  });
});

describe('Absences fix works = 0', () => {
  it('never schedules a sick worker on a sick day', () => {
    const sickDays = ['2026-10-12', '2026-10-13', '2026-10-14'];
    const absences = sickDays.map((date): Absence => ({
      employeeId: TOMMI,
      date,
      type: 'sick',
      creditedHours: 0,
    }));
    const input = buildPlanInput(planningState(2, absences), BLOCK_START);
    const result = solvePlan(input);
    if (result.kind !== 'solved') throw new Error(`Expected a plan, got ${result.kind}`);

    // The validator reports any assignment of an absent worker.
    expect(input.absences).toHaveLength(3);
    expect(violationsOf(input, result.assignments)).toEqual([]);
  });
});

describe('Weekly workday caps limit capacity', () => {
  it('is infeasible when the jobs need more workdays than the contracts allow', () => {
    const input = buildPlanInput(planningState(3), BLOCK_START);

    expect(solvePlan(input).kind).toBe('infeasible');
  });
});
