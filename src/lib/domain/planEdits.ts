// Manual edits: the office's changes to a generated draft. Only the draft can be edited,
// because published plans don't change.
//
// Edits never refuse a change that breaks a hard rule: the office may know something the
// rules don't. Instead the draft is checked with the shared validator, so the office sees
// what an edit breaks before and after applying it.
import type { IsoDate } from './dates';
import { assignmentsWithStatus, draftPlan, jobsOfPlan } from './plans';
import type { AppState, Assignment, EmployeeId, Job, JobId, Pair } from './types';
import { validateSchedule, type ScheduleViolation } from './validator';

export type DraftEdit =
  /**
   * The two workers trade places for the whole day, so pairs stay together. If one of
   * them has the day off, the other simply hands over their jobs.
   */
  | { kind: 'swap_workers'; date: IsoDate; employeeId: EmployeeId; otherEmployeeId: EmployeeId }
  /** The job goes to another pair. */
  | { kind: 'move_job'; jobId: JobId; toPair: Pair };

function swapped(employeeId: EmployeeId, first: EmployeeId, second: EmployeeId): EmployeeId {
  if (employeeId === first) return second;
  if (employeeId === second) return first;
  return employeeId;
}

function jobIdsOn(jobs: readonly Job[], date: IsoDate): Set<JobId> {
  return new Set(jobs.filter((job) => job.date === date).map((job) => job.id));
}

/** Swaps two workers in every assignment on `date`; other days are untouched. */
export function swapWorkers<A extends Assignment>(
  assignments: readonly A[],
  jobs: readonly Job[],
  date: IsoDate,
  first: EmployeeId,
  second: EmployeeId,
): A[] {
  const jobIdsOnDate = jobIdsOn(jobs, date);
  return assignments.map((assignment) =>
    jobIdsOnDate.has(assignment.jobId)
      ? {
          ...assignment,
          employeeA: swapped(assignment.employeeA, first, second),
          employeeB: swapped(assignment.employeeB, first, second),
        }
      : assignment,
  );
}

/** Gives the job to another pair. */
export function moveJob<A extends Assignment>(
  assignments: readonly A[],
  jobId: JobId,
  toPair: Pair,
): A[] {
  return assignments.map((assignment) =>
    assignment.jobId === jobId
      ? { ...assignment, employeeA: toPair.employeeA, employeeB: toPair.employeeB }
      : assignment,
  );
}

/** Applies the edit to the draft and marks the draft as edited by hand. */
export function editDraft(state: AppState, edit: DraftEdit): AppState {
  const draft = draftPlan(state);
  if (!draft) throw new Error('There is no draft to edit.');
  const draftAssignments = state.assignments.filter((assignment) => assignment.planId === draft.id);
  const otherAssignments = state.assignments.filter((assignment) => assignment.planId !== draft.id);
  const editedAssignments =
    edit.kind === 'swap_workers'
      ? swapWorkers(
          draftAssignments,
          jobsOfPlan(state, draft),
          edit.date,
          edit.employeeId,
          edit.otherEmployeeId,
        )
      : moveJob(draftAssignments, edit.jobId, edit.toPair);
  return {
    ...state,
    plans: state.plans.map((plan) =>
      plan.id === draft.id ? { ...plan, manuallyEdited: true } : plan,
    ),
    assignments: [...otherAssignments, ...editedAssignments],
  };
}

/** The pairs that work in the draft on `date`, each listed once: the targets for a job move. */
export function draftPairsOn(state: AppState, date: IsoDate): Pair[] {
  const draft = draftPlan(state);
  if (!draft) return [];
  const jobIdsOnDate = jobIdsOn(jobsOfPlan(state, draft), date);
  const pairsByKey = new Map(
    assignmentsWithStatus(state, 'draft')
      .filter((assignment) => jobIdsOnDate.has(assignment.jobId))
      .map(({ employeeA, employeeB }): [string, Pair] => [
        [employeeA, employeeB].sort().join('+'),
        { employeeA, employeeB },
      ]),
  );
  return [...pairsByKey.values()];
}

/**
 * Every hard rule the draft breaks. Blocks never overlap, so the draft's weeks hold no
 * approved work and the draft can be checked on its own.
 */
export function draftViolations(state: AppState): ScheduleViolation[] {
  const draft = draftPlan(state);
  if (!draft) return [];
  return validateSchedule({
    employees: state.employees,
    jobs: jobsOfPlan(state, draft),
    assignments: assignmentsWithStatus(state, 'draft'),
    absences: state.absences,
  });
}
