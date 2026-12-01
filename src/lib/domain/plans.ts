// Plans: storing a generated block as a draft, approving it, and reading stored plans back
// (for the schedule, the balances and the next block's planning input).
//
// Blocks are appended one after another and never overlap. The block to plan next is the
// one after the last approved plan, so generating again while a draft exists replaces
// that draft instead of planning a further block. Approved plans are never changed here,
// which keeps "only one approved plan covers a date" true by construction.
//
// The demo models one leveling period, so no block is planned past its end.
import { calculateBalances, levelingPeriodEnd, type EmployeeBalance } from './balance';
import { SCHEDULE_REMINDER_DAY } from './constants';
import { addDays, dayInWeek, mondayOf, type IsoDate } from './dates';
import { generateJobs } from './jobs';
import { planBlockEnd, type PlanningState } from './planInput';
import { summarizePlan, type EmployeePlanSummary } from './planSummary';
import type {
  AppState,
  ApprovedPlan,
  Assignment,
  DraftPlan,
  Job,
  Plan,
  PlanId,
  PlanStatus,
} from './types';
import { validateSchedule, type ScheduleViolation } from './validator';

/** The plan dates `storeDraftPlan` needs; a `PlanInput` fits. */
export interface PlanBlock {
  startDate: IsoDate;
  endDate: IsoDate;
}

/** Every stored plan, draft and approved, oldest block first. */
export function storedPlans(state: AppState): Plan[] {
  return state.plans.toSorted((first, second) => first.startDate.localeCompare(second.startDate));
}

/** Published plans, oldest block first. */
export function approvedPlans(state: AppState): ApprovedPlan[] {
  return storedPlans(state).filter((plan): plan is ApprovedPlan => plan.status === 'approved');
}

function lastApprovedPlan(state: AppState): ApprovedPlan | undefined {
  return approvedPlans(state).at(-1);
}

/** Monday of the block to plan next: the period start, or the day after the last approved plan. */
export function nextBlockStart(state: AppState): IsoDate {
  const lastApproved = lastApprovedPlan(state);
  return lastApproved ? addDays(lastApproved.endDate, 1) : mondayOf(state.periodStart);
}

/** Whether the next block still lies inside the leveling period, so it can be planned. */
export function canPlanNextBlock(state: AppState): boolean {
  return planBlockEnd(nextBlockStart(state)) <= levelingPeriodEnd(state.periodStart);
}

/** The draft waiting for approval, if any. There is at most one. */
export function draftPlan(state: AppState): DraftPlan | undefined {
  return state.plans.find((plan): plan is DraftPlan => plan.status === 'draft');
}

function assignmentsOfPlans(state: AppState, planIds: ReadonlySet<PlanId>): Assignment[] {
  return state.assignments
    .filter((assignment) => planIds.has(assignment.planId))
    .map(({ jobId, employeeA, employeeB }) => ({ jobId, employeeA, employeeB }));
}

/** The assignments of all plans with the given status. */
export function assignmentsWithStatus(state: AppState, status: PlanStatus): Assignment[] {
  return assignmentsOfPlans(
    state,
    new Set(state.plans.filter((plan) => plan.status === status).map((plan) => plan.id)),
  );
}

/** The draft or approved plan whose block contains the date, if any. Blocks never overlap. */
export function planCovering(state: AppState, date: IsoDate): Plan | undefined {
  return state.plans.find((plan) => plan.startDate <= date && date <= plan.endDate);
}

/**
 * The plan the schedule shows first: the draft waiting for approval, else the approved
 * plan running today, else the latest approved plan.
 */
export function planOnDisplay(state: AppState): Plan | undefined {
  return draftPlan(state) ?? planCovering(state, state.today) ?? approvedPlans(state).at(-1);
}

/** The Monday of the week to show in `plan`: today's week if the plan covers today, else its first. */
export function weekToShowIn(plan: Plan, today: IsoDate): IsoDate {
  return plan.startDate <= today && today <= plan.endDate
    ? mondayOf(today)
    : mondayOf(plan.startDate);
}

/** The week the schedule shows first: inside `planOnDisplay`, so it follows the clock. */
export function weekOnDisplay(state: AppState): IsoDate | undefined {
  const plan = planOnDisplay(state);
  return plan && weekToShowIn(plan, state.today);
}

/**
 * Whether the next block is due, so the office is reminded to plan it: from Thursday of
 * the latest published block's 2nd week until the next block is approved. It stays due
 * after Friday, because a block that is still missing is only more urgent. Before the
 * first plan nothing is due: the office generates the first block when the demo starts.
 */
export function isNextBlockDue(state: AppState): boolean {
  const lastApproved = lastApprovedPlan(state);
  if (!lastApproved || !canPlanNextBlock(state)) return false;
  const dueFrom = dayInWeek(
    lastApproved.startDate,
    SCHEDULE_REMINDER_DAY.week,
    SCHEDULE_REMINDER_DAY.weekday,
  );
  return state.today >= dueFrom;
}

/** Every job on one day, from subscriptions and orders. */
export function jobsOn(state: AppState, date: IsoDate): Job[] {
  return generateJobs(state.customers, state.orders, date, date);
}

/** Every job in the plan's block. */
export function jobsOfPlan(state: AppState, plan: Plan): Job[] {
  return generateJobs(state.customers, state.orders, plan.startDate, plan.endDate);
}

/** What the plan means for each employee, day by day; see `summarizePlan`. */
export function summarizeStoredPlan(state: AppState, plan: Plan): EmployeePlanSummary[] {
  return summarizePlan({
    startDate: plan.startDate,
    endDate: plan.endDate,
    employees: state.employees,
    jobs: jobsOfPlan(state, plan),
    assignments: assignmentsOfPlans(state, new Set([plan.id])),
    absences: state.absences,
  });
}

/**
 * Every hard rule the plan breaks. Blocks never overlap and cover whole weeks, so a plan
 * can be checked on its own, weekly caps included.
 */
export function planViolations(state: AppState, plan: Plan): ScheduleViolation[] {
  return validateSchedule({
    employees: state.employees,
    jobs: jobsOfPlan(state, plan),
    assignments: assignmentsOfPlans(state, new Set([plan.id])),
    absences: state.absences,
  });
}

/**
 * Every employee's balance over the leveling period, seen from the simulated today:
 * approved work counts as done, and the draft counts towards the projection.
 */
export function currentBalances(state: AppState): EmployeeBalance[] {
  return calculateBalances({
    periodStart: state.periodStart,
    today: state.today,
    employees: state.employees,
    jobs: generateJobs(
      state.customers,
      state.orders,
      state.periodStart,
      levelingPeriodEnd(state.periodStart),
    ),
    approvedAssignments: assignmentsWithStatus(state, 'approved'),
    draftAssignments: assignmentsWithStatus(state, 'draft'),
    absences: state.absences,
  });
}

/** What planning reads from the app state: approved work counts as done. */
export function planningStateOf(state: AppState): PlanningState {
  return {
    periodStart: state.periodStart,
    employees: state.employees,
    customers: state.customers,
    orders: state.orders,
    approvedAssignments: assignmentsWithStatus(state, 'approved'),
    absences: state.absences,
  };
}

function withoutPlan(state: AppState, planId: PlanId): AppState {
  return {
    ...state,
    plans: state.plans.filter((plan) => plan.id !== planId),
    assignments: state.assignments.filter((assignment) => assignment.planId !== planId),
  };
}

/**
 * Stores a generated block as the draft, replacing any earlier draft. The block must be
 * the next one; anything else means the state changed while the plan was being solved.
 * It must also lie inside the leveling period.
 */
export function storeDraftPlan(
  state: AppState,
  block: PlanBlock,
  assignments: readonly Assignment[],
): AppState {
  if (block.startDate !== nextBlockStart(state)) {
    throw new Error(`Plan block ${block.startDate} is not the next block to plan.`);
  }
  if (!canPlanNextBlock(state)) {
    throw new Error(`Plan block ${block.startDate} lies past the leveling period.`);
  }
  const previousDraft = draftPlan(state);
  const version = (previousDraft?.version ?? 0) + 1;
  const plan: DraftPlan = {
    id: `plan-${block.startDate}-v${String(version)}`,
    version,
    startDate: block.startDate,
    endDate: block.endDate,
    status: 'draft',
    createdAt: state.today,
    manuallyEdited: false,
    approvedAt: null,
  };
  const base = previousDraft ? withoutPlan(state, previousDraft.id) : state;
  return {
    ...base,
    plans: [...base.plans, plan],
    assignments: [
      ...base.assignments,
      ...assignments.map((assignment) => ({ ...assignment, planId: plan.id })),
    ],
  };
}

/** Publishes the draft on the simulated today. */
export function approvePlan(state: AppState, planId: PlanId): AppState {
  if (draftPlan(state)?.id !== planId) {
    throw new Error(`Plan ${planId} is not the draft.`);
  }
  return {
    ...state,
    plans: state.plans.map((plan): Plan =>
      plan.id === planId ? { ...plan, status: 'approved', approvedAt: state.today } : plan,
    ),
  };
}
