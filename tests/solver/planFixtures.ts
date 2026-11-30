// Shared fixtures for solver tests: a one-week plan input with chosen targets, and a
// helper that solves a plan input down to each worker's planned workdays.
import { CLEANING_HOURS } from '../../src/lib/domain/constants';
import { generateJobs } from '../../src/lib/domain/jobs';
import type { PlanInput } from '../../src/lib/domain/planInput';
import type { Employee, EmployeeId } from '../../src/lib/domain/types';
import type { MilpSolver } from '../../src/lib/solver/highsSolver';
import { toLpText } from '../../src/lib/solver/linearModel';
import { SOLVER_OPTIONS } from '../../src/lib/solver/solvePlan';
import {
  buildPlanModel,
  decodeWorkdays,
  type PlannedWorkday,
} from '../../src/lib/solver/planModel';
import { weeklyCustomersInEverySlot } from '../domain/scheduleFixtures';

export const WEEK_1 = ['2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08', '2026-10-09'];

/**
 * Demo week 1 with one cleaning in every slot: two workers per slot every day, 80 hours of
 * work in total. Each employee gets the target hours given for them.
 */
export function oneWeekInput(
  employees: readonly Employee[],
  targetHours: Readonly<Record<EmployeeId, number>>,
): PlanInput {
  return {
    startDate: '2026-10-05',
    endDate: '2026-10-11',
    workdays: WEEK_1,
    employees: employees.map((employee) => ({
      ...employee,
      targetHours: targetHours[employee.id] ?? 0,
    })),
    jobs: generateJobs(weeklyCustomersInEverySlot(1), [], '2026-10-05', '2026-10-09'),
    absences: [],
  };
}

export function solveWorkdays(solver: MilpSolver, input: PlanInput): PlannedWorkday[] {
  const planModel = buildPlanModel(input);
  const result = solver.solve(toLpText(planModel.model), SOLVER_OPTIONS);
  if (result.kind !== 'solved') throw new Error(`Expected a plan, got ${result.kind}`);
  return decodeWorkdays(planModel, result.variableValues);
}

export function plannedHours(workdays: readonly PlannedWorkday[], employeeId: EmployeeId): number {
  return workdays
    .filter((workday) => workday.employeeId === employeeId)
    .reduce((hours, workday) => hours + CLEANING_HOURS * workday.slots.length, 0);
}
