// Plan solving: the one entry point from a PlanInput to a checked plan. It builds the
// model, solves it, pairs the planned workers, and runs the validator before returning:
// a plan that breaks a hard rule is never returned as planned. The browser runs this
// inside a Web Worker; tests run it directly in Node.
import type { PlanInput } from '../domain/planInput';
import { summarizePlan, type EmployeePlanSummary } from '../domain/planSummary';
import type { Assignment } from '../domain/types';
import { validateSchedule, type ScheduleViolation } from '../domain/validator';
import type { MilpSolveOptions, MilpSolver } from './highsSolver';
import { diagnoseInfeasibility, type InfeasibilityReason } from './infeasibility';
import { toLpText } from './linearModel';
import { pairPlannedWorkers } from './pairing';
import { buildPlanModel, decodeWorkdays } from './planModel';

/**
 * At the time limit the solver keeps the best plan found. The search stops at whichever
 * gap is proven first. With balances close to 0 the objective is small, so 1% alone
 * means proving an almost exact optimum: on the seed that took 35 s for weeks 1–3. The
 * absolute gap of 40 points (4 h of deviation or two single-cleaning days, summed over
 * the team) proves the same plan for weeks 1–3 in about 2.5 s.
 */
export const SOLVER_OPTIONS: MilpSolveOptions = {
  timeLimitSeconds: 20,
  relativeGap: 0.01,
  absoluteGap: 40,
};

export type PlanResult =
  | {
      kind: 'planned';
      /** False when the time limit stopped the search before the plan was proven near-best. */
      provenOptimal: boolean;
      assignments: Assignment[];
      summary: EmployeePlanSummary[];
    }
  | { kind: 'infeasible'; reasons: InfeasibilityReason[] }
  /** The solver's plan broke a hard rule; this would be a bug in the model. */
  | { kind: 'invalid'; violations: ScheduleViolation[] }
  | { kind: 'failed'; reason: string };

export function solvePlan(milpSolver: MilpSolver, input: PlanInput): PlanResult {
  const planModel = buildPlanModel(input);
  const result = milpSolver.solve(toLpText(planModel.model), SOLVER_OPTIONS);
  if (result.kind === 'infeasible') {
    return { kind: 'infeasible', reasons: diagnoseInfeasibility(input) };
  }
  if (result.kind === 'failed') return result;

  const assignments = pairPlannedWorkers(
    decodeWorkdays(planModel, result.variableValues),
    input.jobs,
  );
  const plan = { ...input, assignments };
  const violations = validateSchedule(plan);
  if (violations.length > 0) return { kind: 'invalid', violations };
  return {
    kind: 'planned',
    provenOptimal: result.provenOptimal,
    assignments,
    summary: summarizePlan(plan),
  };
}
