// Sick report: a worker calls in sick for the next few workdays, starting today.
//
// Each day becomes an absence credited with the hours the worker had in the published
// plan, so the sickness is neutral to their balance even after a replacement takes over
// the jobs. For each day with published work, a cover request opens: the partner keeps
// the jobs, so one replacement takes the sick worker's place for the whole day. Days only
// in a draft get no request; the draft shows the absence as a violation until it is
// generated again.
import { SICK_REPORT_WORKDAYS } from './constants';
import { workdaysFrom, type IsoDate } from './dates';
import { appendToEventLog } from './eventLog';
import { generateJobs } from './jobs';
import { openOfferRequest } from './offerRequests';
import { assignmentsWithStatus } from './plans';
import type {
  Absence,
  AppState,
  EmployeeId,
  EventLogEntry,
  OfferRequest,
  OfferSubject,
} from './types';
import {
  absentWorkerDays,
  groupByWorkerDay,
  hoursOf,
  toWorkerShifts,
  workerDayKey,
  type WorkerDay,
} from './workerShifts';

/** The worker's published work on `date`, if any. */
function publishedWorkerDay(
  state: AppState,
  employeeId: EmployeeId,
  date: IsoDate,
): WorkerDay | undefined {
  const jobsOnDate = generateJobs(state.customers, state.orders, date, date);
  return groupByWorkerDay(
    toWorkerShifts(assignmentsWithStatus(state, 'approved'), jobsOnDate),
  ).find((workerDay) => workerDay.employeeId === employeeId);
}

function coverRequestFor(workerDay: WorkerDay): OfferSubject {
  return {
    kind: 'sick_cover',
    date: workerDay.date,
    jobIds: workerDay.shifts.map((shift) => shift.job.id),
    absentEmployeeId: workerDay.employeeId,
    partnerId: workerDay.shifts[0].partnerId,
  };
}

/**
 * Records the worker as sick for the next workdays from today and opens a cover request
 * for every day with published work. Days already recorded as absent are left as they are.
 */
export function reportSick(state: AppState, employeeId: EmployeeId): AppState {
  if (!state.employees.some((employee) => employee.id === employeeId)) {
    throw new Error(`Employee ${employeeId} does not exist.`);
  }
  const alreadyAbsent = absentWorkerDays(state.absences);
  const dates = workdaysFrom(state.today, SICK_REPORT_WORKDAYS).filter(
    (date) => !alreadyAbsent.has(workerDayKey(employeeId, date)),
  );
  if (dates.length === 0) return state;
  const workerDays = dates.flatMap((date) => publishedWorkerDay(state, employeeId, date) ?? []);
  const absences = dates.map((date): Absence => ({
    employeeId,
    date,
    type: 'sick',
    creditedHours: hoursOfDay(workerDays, date),
  }));
  // The absences come first, so the sick worker is never a candidate for their own cover.
  const withAbsences = appendToEventLog({ ...state, absences: [...state.absences, ...absences] }, [
    { at: state.today, kind: 'sick_reported', employeeId, dates },
  ]);
  return workerDays
    .map(coverRequestFor)
    .reduce((current, subject) => openOfferRequest(current, subject), withAbsences);
}

function hoursOfDay(workerDays: readonly WorkerDay[], date: IsoDate): number {
  const workerDay = workerDays.find((day) => day.date === date);
  return workerDay ? hoursOf(workerDay) : 0;
}

export type SickReport = Extract<EventLogEntry, { kind: 'sick_reported' }>;

/** The sick calls made on `date`, for the office's notice that day. */
export function sickReportsOn(state: AppState, date: IsoDate): SickReport[] {
  return state.eventLog.filter(
    (entry): entry is SickReport => entry.kind === 'sick_reported' && entry.at === date,
  );
}

/** The cover requests a sick call opened: one per day with published work. */
export function coverRequestsOf(state: AppState, report: SickReport): OfferRequest[] {
  return state.offerRequests.filter(
    (request) =>
      request.subject.kind === 'sick_cover' &&
      request.subject.absentEmployeeId === report.employeeId &&
      report.dates.includes(request.subject.date),
  );
}
