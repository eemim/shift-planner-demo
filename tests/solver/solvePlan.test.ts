import { beforeAll, describe, expect, it } from 'vitest';
import { generateJobs } from '../../src/lib/domain/jobs';
import { buildPlanInput, type PlanningState } from '../../src/lib/domain/planInput';
import { summarizePlan } from '../../src/lib/domain/planSummary';
import { createSeedState } from '../../src/lib/domain/seed';
import type { Absence } from '../../src/lib/domain/types';
import { createMilpSolver, type MilpSolver } from '../../src/lib/solver/highsSolver';
import { solvePlan } from '../../src/lib/solver/solvePlan';
import { BLOCK_1, EMPLOYEES, TOMMI, weeklyCustomersInEverySlot } from '../domain/scheduleFixtures';

let solver: MilpSolver;

beforeAll(async () => {
  solver = await createMilpSolver();
});

/** Six seed employees with `customersPerSlot` weekly customers in every slot. */
function sixEmployeeState(customersPerSlot: number, absences: Absence[] = []): PlanningState {
  return {
    periodStart: BLOCK_1.startDate,
    employees: EMPLOYEES,
    customers: weeklyCustomersInEverySlot(customersPerSlot),
    orders: [],
    approvedAssignments: [],
    absences,
  };
}

describe('The full demo seed is planned within the time limit', () => {
  it('plans weeks 1–3 for all 10 employees in under 20 s and levels their hours', () => {
    const input = buildPlanInput(
      { ...createSeedState(), approvedAssignments: [], absences: [] },
      BLOCK_1.startDate,
    );
    const startedAt = performance.now();
    const result = solvePlan(solver, input);
    const elapsedMs = performance.now() - startedAt;
    if (result.kind !== 'planned') throw new Error(`Expected a plan, got ${result.kind}`);

    expect(elapsedMs).toBeLessThan(20_000);
    expect(result.assignments).toHaveLength(input.jobs.length);
    // 8 h days can't hit every block target exactly; leveling keeps every employee within
    // two workdays of their target.
    const summaries = summarizePlan({ ...input, assignments: result.assignments });
    const deviations = input.employees.map((employee) => {
      const summary = summaries.find((candidate) => candidate.employeeId === employee.id);
      const hours = summary?.weeks.reduce((sum, week) => sum + week.hours, 0) ?? 0;
      return Math.abs(hours - employee.targetHours);
    });
    expect(Math.max(...deviations)).toBeLessThanOrEqual(16);
  }, 30_000);
});

describe('A plan is returned only when it passes the validator', () => {
  it('returns assignments that leave a sick worker off', () => {
    const sickTommi: Absence = {
      employeeId: TOMMI,
      date: '2026-10-12',
      type: 'sick',
      creditedHours: 0,
    };
    const result = solvePlan(
      solver,
      buildPlanInput(sixEmployeeState(2, [sickTommi]), BLOCK_1.startDate),
    );
    if (result.kind !== 'planned') throw new Error(`Expected a plan, got ${result.kind}`);

    const sickDayJobs = new Set(
      generateJobs(weeklyCustomersInEverySlot(2), [], '2026-10-12', '2026-10-12').map(
        (job) => job.id,
      ),
    );
    const sickDayAssignments = result.assignments.filter((assignment) =>
      sickDayJobs.has(assignment.jobId),
    );
    expect(sickDayAssignments).toHaveLength(sickDayJobs.size);
    expect(
      sickDayAssignments.filter(
        (assignment) => assignment.employeeA === TOMMI || assignment.employeeB === TOMMI,
      ),
    ).toEqual([]);
  });
});

describe('An impossible block reports the likely cause', () => {
  it('names the slots that need more workers than are available', () => {
    const result = solvePlan(solver, buildPlanInput(sixEmployeeState(4), BLOCK_1.startDate));

    expect(result).toMatchObject({ kind: 'infeasible' });
    expect(result.kind === 'infeasible' && result.reasons).toContainEqual({
      kind: 'not_enough_workers',
      date: BLOCK_1.startDate,
      slot: 'AM',
      needed: 8,
      available: 6,
    });
  });

  // Three cleanings per slot need 6 workers a day, 30 workdays a week; the contracts of
  // the six employees allow 5 + 5 + 5 + 5 + 4 + 3 = 27.
  it('names the weeks that need more workdays than the contracts allow', () => {
    const result = solvePlan(solver, buildPlanInput(sixEmployeeState(3), BLOCK_1.startDate));

    expect(result).toEqual({
      kind: 'infeasible',
      reasons: ['2026-10-05', '2026-10-12', '2026-10-19'].map((weekStart) => ({
        kind: 'not_enough_workdays',
        weekStart,
        needed: 30,
        available: 27,
      })),
    });
  });
});
