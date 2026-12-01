// Worker shifts: the per-worker view of assignments. An assignment names a pair for a
// job, but most rules (double booking, weekly caps, hours) are about one worker, so the
// validator and the balance calculator both read assignments through this view.
import { CLEANING_HOURS } from './constants';
import type { IsoDate } from './dates';
import type { Absence, Assignment, EmployeeId, Job } from './types';

/** One worker's part in one job: each assignment yields one shift per pair member. */
export interface WorkerShift {
  employeeId: EmployeeId;
  partnerId: EmployeeId;
  job: Job;
}

/** Assignments whose job is not in `jobs` are left out; the validator reports them. */
export function toWorkerShifts(
  assignments: readonly Assignment[],
  jobs: readonly Job[],
): WorkerShift[] {
  const jobsById = new Map(jobs.map((job) => [job.id, job]));
  return assignments.flatMap((assignment) => {
    const job = jobsById.get(assignment.jobId);
    if (!job) return [];
    // A pair of one worker is reported by the validator as such; counting that worker
    // twice would add a false double booking and double hours.
    if (assignment.employeeA === assignment.employeeB) {
      return [{ employeeId: assignment.employeeA, partnerId: assignment.employeeB, job }];
    }
    return [
      { employeeId: assignment.employeeA, partnerId: assignment.employeeB, job },
      { employeeId: assignment.employeeB, partnerId: assignment.employeeA, job },
    ];
  });
}

/** Key for one pair, the same whichever member comes first. */
export function pairKey(first: EmployeeId, second: EmployeeId): string {
  return [first, second].sort().join('+');
}

/** Key for grouping shifts by worker and day. */
export function workerDayKey(employeeId: EmployeeId, date: IsoDate): string {
  return `${employeeId}|${date}`;
}

/** All of one worker's shifts on one day; a worker day always has at least one shift. */
export interface WorkerDay {
  employeeId: EmployeeId;
  date: IsoDate;
  shifts: [WorkerShift, ...WorkerShift[]];
}

export function groupByWorkerDay(shifts: readonly WorkerShift[]): WorkerDay[] {
  const shiftsPerKey = Map.groupBy(shifts, (shift) =>
    workerDayKey(shift.employeeId, shift.job.date),
  );
  return [...shiftsPerKey.values()].flatMap(([first, ...rest]) =>
    first ? [{ employeeId: first.employeeId, date: first.job.date, shifts: [first, ...rest] }] : [],
  );
}

export function hoursOf(workerDay: WorkerDay): number {
  return workerDay.shifts.length * CLEANING_HOURS;
}

/** The worker days on which someone is absent, keyed by `workerDayKey`. */
export function absentWorkerDays(absences: readonly Absence[]): Set<string> {
  return new Set(absences.map((absence) => workerDayKey(absence.employeeId, absence.date)));
}
