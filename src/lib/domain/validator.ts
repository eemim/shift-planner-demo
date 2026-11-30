// Hard-constraint validator: the single check that a schedule obeys the hard rules.
// It runs on every solver result before the result is stored as a draft, and on manual
// edits to show the office what an edit breaks. It reports every violation rather than
// stopping at the first, so the office sees all problems at once.
import { CONTRACTS, SLOTS } from './constants';
import { mondayOf, type IsoDate } from './dates';
import { groupByWorkerDay, toWorkerShifts, workerDayKey, type WorkerDay } from './workerShifts';
import type { Absence, Assignment, Employee, EmployeeId, Job, JobId, Slot } from './types';

export type ScheduleViolation =
  | { rule: 'job_unassigned'; jobId: JobId }
  | { rule: 'job_assigned_twice'; jobId: JobId }
  /** The assignment refers to a job outside the schedule being checked. */
  | { rule: 'unknown_job'; jobId: JobId }
  | { rule: 'unknown_worker'; jobId: JobId; employeeId: EmployeeId }
  | { rule: 'same_worker_twice'; jobId: JobId; employeeId: EmployeeId }
  | { rule: 'worker_double_booked'; employeeId: EmployeeId; date: IsoDate; slot: Slot }
  /** The worker has more than one partner that day: a pair must stay together all day. */
  | { rule: 'pair_split'; employeeId: EmployeeId; date: IsoDate }
  | { rule: 'absent_worker_assigned'; employeeId: EmployeeId; date: IsoDate }
  | {
      rule: 'weekly_cap_exceeded';
      employeeId: EmployeeId;
      weekStart: IsoDate;
      workdays: number;
      cap: number;
    };

export interface ScheduleToValidate {
  employees: readonly Employee[];
  /** Every job the schedule must cover, and only those. */
  jobs: readonly Job[];
  /**
   * The assignments to check. Weekly caps count workdays per ISO week, so this must
   * include every assignment in the weeks the jobs fall in, including locked ones.
   */
  assignments: readonly Assignment[];
  absences: readonly Absence[];
}

function jobCoverageViolations(schedule: ScheduleToValidate): ScheduleViolation[] {
  const assignmentsPerJob = Map.groupBy(schedule.assignments, (assignment) => assignment.jobId);
  const knownJobIds = new Set(schedule.jobs.map((job) => job.id));
  const coverage = schedule.jobs.flatMap((job): ScheduleViolation[] => {
    const count = assignmentsPerJob.get(job.id)?.length ?? 0;
    if (count === 0) return [{ rule: 'job_unassigned', jobId: job.id }];
    if (count > 1) return [{ rule: 'job_assigned_twice', jobId: job.id }];
    return [];
  });
  const unknownJobs = [...assignmentsPerJob.keys()]
    .filter((jobId) => !knownJobIds.has(jobId))
    .map((jobId): ScheduleViolation => ({ rule: 'unknown_job', jobId }));
  return [...coverage, ...unknownJobs];
}

function pairViolations(schedule: ScheduleToValidate): ScheduleViolation[] {
  const knownEmployeeIds = new Set(schedule.employees.map((employee) => employee.id));
  return schedule.assignments.flatMap(({ jobId, employeeA, employeeB }): ScheduleViolation[] => {
    if (employeeA === employeeB) {
      return [{ rule: 'same_worker_twice', jobId, employeeId: employeeA }];
    }
    return [employeeA, employeeB]
      .filter((employeeId) => !knownEmployeeIds.has(employeeId))
      .map((employeeId) => ({ rule: 'unknown_worker', jobId, employeeId }));
  });
}

function doubleBookings(workerDays: readonly WorkerDay[]): ScheduleViolation[] {
  return workerDays.flatMap(({ employeeId, date, shifts }) =>
    SLOTS.filter((slot) => shifts.filter((shift) => shift.job.slot === slot).length > 1).map(
      (slot): ScheduleViolation => ({ rule: 'worker_double_booked', employeeId, date, slot }),
    ),
  );
}

function splitPairs(workerDays: readonly WorkerDay[]): ScheduleViolation[] {
  return workerDays
    .filter(({ shifts }) => new Set(shifts.map((shift) => shift.partnerId)).size > 1)
    .map(({ employeeId, date }) => ({ rule: 'pair_split', employeeId, date }));
}

function absentWorkersAssigned(
  workerDays: readonly WorkerDay[],
  absences: readonly Absence[],
): ScheduleViolation[] {
  const absentKeys = new Set(
    absences.map((absence) => workerDayKey(absence.employeeId, absence.date)),
  );
  return workerDays
    .filter(({ employeeId, date }) => absentKeys.has(workerDayKey(employeeId, date)))
    .map(({ employeeId, date }) => ({ rule: 'absent_worker_assigned', employeeId, date }));
}

function weeklyCapViolations(
  workerDays: readonly WorkerDay[],
  employees: readonly Employee[],
): ScheduleViolation[] {
  return employees.flatMap((employee) => {
    const cap = CONTRACTS[employee.contractPct].maxWorkdaysPerWeek;
    const ownDays = workerDays.filter((workerDay) => workerDay.employeeId === employee.id);
    const workdaysPerWeek = Map.groupBy(ownDays, (workerDay) => mondayOf(workerDay.date));
    return [...workdaysPerWeek]
      .filter(([, workdays]) => workdays.length > cap)
      .map(([weekStart, workdays]): ScheduleViolation => ({
        rule: 'weekly_cap_exceeded',
        employeeId: employee.id,
        weekStart,
        workdays: workdays.length,
        cap,
      }));
  });
}

/** Every hard-rule violation in the schedule; an empty list means the schedule is valid. */
export function validateSchedule(schedule: ScheduleToValidate): ScheduleViolation[] {
  const workerDays = groupByWorkerDay(toWorkerShifts(schedule.assignments, schedule.jobs));
  return [
    ...jobCoverageViolations(schedule),
    ...pairViolations(schedule),
    ...doubleBookings(workerDays),
    ...splitPairs(workerDays),
    ...absentWorkersAssigned(workerDays, schedule.absences),
    ...weeklyCapViolations(workerDays, schedule.employees),
  ];
}
