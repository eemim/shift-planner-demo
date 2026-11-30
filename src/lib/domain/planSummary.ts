// Plan summary: what a plan means for each employee, as the UI shows it: planned hours
// and workdays per week, and for every day of the plan either the work (jobs and
// partner) or the reason for the day off.
//
// A sick day is shown as sick even while the worker still has its jobs: they stay
// assigned in the published plan until the office approves a replacement. Such a day is
// not counted as work, and the partner's day notes that their partner is sick.
//
// Day-off reasons: weekends and sick days are clear. Of the remaining days off in a week,
// 5 − (weekly workday cap) are `contract` days (none for full-time), given to the days
// closest to the weekend first; any further days off are `leveling` days, which keep the
// hours on target over the leveling period.
import { CONTRACTS, SLOTS, WORKDAYS_PER_WEEK } from './constants';
import { addDays, daysBetween, isoWeekday, isWorkday, mondayOf, type IsoDate } from './dates';
import {
  absentWorkerDays,
  groupByWorkerDay,
  hoursOf,
  toWorkerShifts,
  workerDayKey,
  type WorkerDay,
} from './workerShifts';
import type { Absence, Assignment, Employee, EmployeeId, Job } from './types';

export type DayOffReason = 'weekend' | 'contract' | 'leveling' | 'sick';

export type PlanDay =
  /**
   * `jobs` are the day's cleanings in slot order: AM before PM. `partnerSick`: the partner
   * called in sick and still waits for a replacement.
   */
  | { date: IsoDate; kind: 'work'; jobs: Job[]; partnerId: EmployeeId; partnerSick: boolean }
  | { date: IsoDate; kind: 'off'; reason: DayOffReason };

export interface PlanWeek {
  weekStart: IsoDate;
  hours: number;
  workdays: number;
}

export interface EmployeePlanSummary {
  employeeId: EmployeeId;
  weeks: PlanWeek[];
  /** Every calendar day of the plan, weekends included. */
  days: PlanDay[];
}

export interface PlanToSummarize {
  startDate: IsoDate;
  endDate: IsoDate;
  employees: readonly Employee[];
  jobs: readonly Job[];
  assignments: readonly Assignment[];
  absences: readonly Absence[];
}

/** 0 for Mon and Fri, 1 for Tue and Thu, 2 for Wed. */
function distanceToWeekend(date: IsoDate): number {
  const weekday = isoWeekday(date);
  return Math.min(weekday - 1, WORKDAYS_PER_WEEK - weekday);
}

/** Days off closest to the weekend first; Friday before Monday. */
function compareForContractDayOff(first: IsoDate, second: IsoDate): number {
  return distanceToWeekend(first) - distanceToWeekend(second) || second.localeCompare(first);
}

function workDay(workerDay: WorkerDay, sickDays: ReadonlySet<string>): PlanDay {
  const partnerId = workerDay.shifts[0].partnerId;
  return {
    date: workerDay.date,
    kind: 'work',
    jobs: workerDay.shifts
      .map((shift) => shift.job)
      .toSorted((first, second) => SLOTS.indexOf(first.slot) - SLOTS.indexOf(second.slot)),
    partnerId,
    partnerSick: sickDays.has(workerDayKey(partnerId, workerDay.date)),
  };
}

/** The days of one week for one employee, with a reason for every day off. */
function weekDays(
  employee: Employee,
  weekDates: readonly IsoDate[],
  workerDays: ReadonlyMap<string, WorkerDay>,
  sickDays: ReadonlySet<string>,
): PlanDay[] {
  const keyOf = (date: IsoDate) => workerDayKey(employee.id, date);
  const ownDaysOff = weekDates.filter(
    (date) => isWorkday(date) && !workerDays.has(keyOf(date)) && !sickDays.has(keyOf(date)),
  );
  const contractDaysOff = new Set(
    ownDaysOff
      .toSorted(compareForContractDayOff)
      .slice(0, WORKDAYS_PER_WEEK - CONTRACTS[employee.contractPct].maxWorkdaysPerWeek),
  );
  return weekDates.map((date): PlanDay => {
    const workerDay = workerDays.get(keyOf(date));
    if (workerDay) return workDay(workerDay, sickDays);
    if (!isWorkday(date)) return { date, kind: 'off', reason: 'weekend' };
    if (sickDays.has(keyOf(date))) return { date, kind: 'off', reason: 'sick' };
    return { date, kind: 'off', reason: contractDaysOff.has(date) ? 'contract' : 'leveling' };
  });
}

export function summarizePlan(plan: PlanToSummarize): EmployeePlanSummary[] {
  const sickDays = absentWorkerDays(plan.absences);
  const workerDays = new Map(
    groupByWorkerDay(toWorkerShifts(plan.assignments, plan.jobs))
      .map((workerDay): [string, WorkerDay] => [
        workerDayKey(workerDay.employeeId, workerDay.date),
        workerDay,
      ])
      .filter(([key]) => !sickDays.has(key)),
  );
  const planDates = Array.from(
    { length: daysBetween(plan.startDate, plan.endDate) + 1 },
    (_, day) => addDays(plan.startDate, day),
  );
  const weeks = [...Map.groupBy(planDates, (date) => mondayOf(date))];

  return plan.employees.map((employee) => {
    const ownWorkerDays = (dates: readonly IsoDate[]) =>
      dates.flatMap((date) => workerDays.get(workerDayKey(employee.id, date)) ?? []);
    return {
      employeeId: employee.id,
      weeks: weeks.map(([weekStart, dates]) => ({
        weekStart,
        hours: ownWorkerDays(dates).reduce((hours, workerDay) => hours + hoursOf(workerDay), 0),
        workdays: ownWorkerDays(dates).length,
      })),
      days: weeks.flatMap(([, dates]) => weekDays(employee, dates, workerDays, sickDays)),
    };
  });
}
