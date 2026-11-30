// Offer candidates: who may be offered a shift on a given day, and in which priority
// group. Sick cover and extra work share these groups.
//
// A candidate has no work that day (approved or draft) and is not absent. The groups, in
// order of priority:
//   1. behind target: projected period-end balance below 0, most negative first
//   2. part-time workers (80% / 60%) with the day off
//   3. full-time workers with the day off; a full-time worker has no contract days off,
//      so any day off is a leveling day
// Each worker sits only in the highest group they qualify for.
import type { IsoDate } from './dates';
import { generateJobs } from './jobs';
import { assignmentsWithStatus, currentBalances } from './plans';
import type { AppState, Employee, EmployeeId } from './types';
import { absentWorkerDays, toWorkerShifts, workerDayKey } from './workerShifts';

export type CandidatePriority = 'behind_target' | 'part_time' | 'full_time';

export interface CandidateGroup {
  priority: CandidatePriority;
  employeeIds: EmployeeId[];
}

/** Workers with no work and no absence on `date`, in the order of `state.employees`. */
export function freeWorkersOn(state: AppState, date: IsoDate): Employee[] {
  const jobsOnDate = generateJobs(state.customers, state.orders, date, date);
  const working = new Set(
    toWorkerShifts(
      [...assignmentsWithStatus(state, 'approved'), ...assignmentsWithStatus(state, 'draft')],
      jobsOnDate,
    ).map((shift) => shift.employeeId),
  );
  const absent = absentWorkerDays(state.absences);
  return state.employees.filter(
    (employee) => !working.has(employee.id) && !absent.has(workerDayKey(employee.id, date)),
  );
}

/**
 * Sorts free workers into the non-empty priority groups, highest priority first.
 * `projectedBalances` maps each worker to their projected period-end balance.
 */
export function groupCandidates(
  free: readonly Employee[],
  projectedBalances: ReadonlyMap<EmployeeId, number>,
): CandidateGroup[] {
  const balanceOf = (employee: Employee) => projectedBalances.get(employee.id) ?? 0;
  const behindTarget = free
    .filter((employee) => balanceOf(employee) < 0)
    .toSorted((first, second) => balanceOf(first) - balanceOf(second));
  const others = free.filter((employee) => !behindTarget.includes(employee));
  const groups: CandidateGroup[] = [
    { priority: 'behind_target', employeeIds: behindTarget.map((employee) => employee.id) },
    {
      priority: 'part_time',
      employeeIds: others
        .filter((employee) => employee.contractPct < 100)
        .map((employee) => employee.id),
    },
    {
      priority: 'full_time',
      employeeIds: others
        .filter((employee) => employee.contractPct === 100)
        .map((employee) => employee.id),
    },
  ];
  return groups.filter((group) => group.employeeIds.length > 0);
}

/** The priority groups of the workers who are free on `date`, seen from the simulated today. */
export function priorityGroups(state: AppState, date: IsoDate): CandidateGroup[] {
  const projectedBalances = new Map(
    currentBalances(state).map((balance) => [balance.employeeId, balance.projectedBalance]),
  );
  return groupCandidates(freeWorkersOn(state, date), projectedBalances);
}
