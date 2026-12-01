// Offer candidates: who may be offered a shift on a given day, and in which priority
// group. Sick cover and extra work share these groups.
//
// A candidate is not absent and, except in the same-day group, has no work that day
// (approved or draft). The groups, in order of priority (empty groups are left out):
//   - same day (extra work only): workers who work only the other slot that day. The job
//     fills their single-cleaning day and adds no workday. They usually come as a pair;
//     if only one of them accepts, the validator warns of the split pair at approval.
//   - behind target: projected period-end balance below 0, most negative first
//   - part-time: 80% / 60% workers with the day off
//   - full-time: full-time workers with the day off; a full-time worker has no contract
//     days off, so any day off is a leveling day
// Each worker sits only in the highest group they qualify for.
import type { IsoDate } from './dates';
import { assignmentsWithStatus, currentBalances, jobsOn } from './plans';
import type { AppState, Employee, EmployeeId, Slot } from './types';
import { absentWorkerDays, toWorkerShifts, workerDayKey, type WorkerShift } from './workerShifts';

export type CandidatePriority = 'same_day' | 'behind_target' | 'part_time' | 'full_time';

export interface CandidateGroup {
  priority: CandidatePriority;
  employeeIds: EmployeeId[];
}

function shiftsOn(state: AppState, date: IsoDate): WorkerShift[] {
  return toWorkerShifts(
    [...assignmentsWithStatus(state, 'approved'), ...assignmentsWithStatus(state, 'draft')],
    jobsOn(state, date),
  );
}

/** Present workers on `date` who pass `isCandidate`, in the order of `state.employees`. */
function presentWorkersOn(
  state: AppState,
  date: IsoDate,
  isCandidate: (employeeId: EmployeeId) => boolean,
): Employee[] {
  const absent = absentWorkerDays(state.absences);
  return state.employees.filter(
    (employee) => isCandidate(employee.id) && !absent.has(workerDayKey(employee.id, date)),
  );
}

/** Workers with no work and no absence on `date`, in the order of `state.employees`. */
export function freeWorkersOn(state: AppState, date: IsoDate): Employee[] {
  const working = new Set(shiftsOn(state, date).map((shift) => shift.employeeId));
  return presentWorkersOn(state, date, (employeeId) => !working.has(employeeId));
}

/** Workers whose only work on `date` is in the other slot, in the order of `state.employees`. */
export function workersFreeOnlyIn(state: AppState, date: IsoDate, slot: Slot): Employee[] {
  const shifts = shiftsOn(state, date);
  const working = new Set(shifts.map((shift) => shift.employeeId));
  const busyInSlot = new Set(
    shifts.filter((shift) => shift.job.slot === slot).map((shift) => shift.employeeId),
  );
  return presentWorkersOn(
    state,
    date,
    (employeeId) => working.has(employeeId) && !busyInSlot.has(employeeId),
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

/**
 * The priority groups of the workers who are free on `date`, seen from the simulated today.
 * With a `slot` (extra work fills one slot), workers free only in that slot come first.
 */
export function priorityGroups(state: AppState, date: IsoDate, slot?: Slot): CandidateGroup[] {
  const projectedBalances = new Map(
    currentBalances(state).map((balance) => [balance.employeeId, balance.projectedBalance]),
  );
  const groups = groupCandidates(freeWorkersOn(state, date), projectedBalances);
  const sameDay = slot ? workersFreeOnlyIn(state, date, slot) : [];
  if (sameDay.length === 0) return groups;
  return [{ priority: 'same_day', employeeIds: sameDay.map((employee) => employee.id) }, ...groups];
}
