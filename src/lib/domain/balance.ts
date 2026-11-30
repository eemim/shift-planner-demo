// Balance calculator: the single place where a worker's hours are compared with their
// contract target over the 6-week leveling period.
//
// Balance = hours − prorated target; negative means behind target. Days before the
// simulated today are the past: only approved work counts there. Today and later days
// count the approved and draft plan. On a sick day the worker gets the credited hours
// instead of any assignment, so the day is neutral whether or not a replacement has
// taken over the assignments yet.
import { CLEANING_HOURS, CONTRACTS, LEVELING_PERIOD_WEEKS, WORKDAYS_PER_WEEK } from './constants';
import { addDays, mondayOf, workdaysInRange, type IsoDate } from './dates';
import { groupByWorkerDay, toWorkerShifts, workerDayKey } from './workerShifts';
import type { Absence, Assignment, ContractPct, Employee, EmployeeId, Job } from './types';

export interface BalanceInput {
  periodStart: IsoDate;
  today: IsoDate;
  employees: readonly Employee[];
  /** The jobs the assignments refer to. */
  jobs: readonly Job[];
  approvedAssignments: readonly Assignment[];
  draftAssignments: readonly Assignment[];
  absences: readonly Absence[];
}

export interface WeekHours {
  weekStart: IsoDate;
  hours: number;
  targetHours: number;
}

export interface EmployeeBalance {
  employeeId: EmployeeId;
  periodTargetHours: number;
  /** Hours on days before today. */
  hoursToDate: number;
  balanceToDate: number;
  /** Hours to date plus the approved and draft plan for the rest of the period. */
  projectedHours: number;
  projectedBalance: number;
  /** One entry per week of the period. */
  weeks: WeekHours[];
}

/** The last day (a Sunday) of the leveling period that starts on `periodStart`. */
export function levelingPeriodEnd(periodStart: IsoDate): IsoDate {
  return addDays(mondayOf(periodStart), LEVELING_PERIOD_WEEKS * 7 - 1);
}

/** The weekly target spread evenly over the workdays: the prorated target of one day. */
export function dailyTargetHours(contractPct: ContractPct): number {
  return CONTRACTS[contractPct].weeklyTargetHours / WORKDAYS_PER_WEEK;
}

/** Cleaning hours per worker and day, keyed by `workerDayKey`. */
function hoursPerWorkerDay(
  assignments: readonly Assignment[],
  jobs: readonly Job[],
): Map<string, number> {
  return new Map(
    groupByWorkerDay(toWorkerShifts(assignments, jobs)).map(({ employeeId, date, shifts }) => [
      workerDayKey(employeeId, date),
      shifts.length * CLEANING_HOURS,
    ]),
  );
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** Balances for every employee, in the order of `input.employees`. */
export function calculateBalances(input: BalanceInput): EmployeeBalance[] {
  const workedHours = hoursPerWorkerDay(input.approvedAssignments, input.jobs);
  const plannedHours = hoursPerWorkerDay(
    [...input.approvedAssignments, ...input.draftAssignments],
    input.jobs,
  );
  const sickCredits = new Map(
    input.absences.map((absence) => [
      workerDayKey(absence.employeeId, absence.date),
      absence.creditedHours,
    ]),
  );
  const periodDays = workdaysInRange(input.periodStart, levelingPeriodEnd(input.periodStart));
  const pastDays = periodDays.filter((date) => date < input.today);

  return input.employees.map((employee) => {
    const hoursOn = (date: IsoDate): number => {
      const key = workerDayKey(employee.id, date);
      const hours = date < input.today ? workedHours.get(key) : plannedHours.get(key);
      return sickCredits.get(key) ?? hours ?? 0;
    };
    const weeklyTargetHours = CONTRACTS[employee.contractPct].weeklyTargetHours;
    const periodTargetHours = weeklyTargetHours * LEVELING_PERIOD_WEEKS;
    const hoursToDate = sum(pastDays.map(hoursOn));
    const projectedHours = sum(periodDays.map(hoursOn));
    const daysPerWeek = Map.groupBy(periodDays, (date) => mondayOf(date));

    return {
      employeeId: employee.id,
      periodTargetHours,
      hoursToDate,
      balanceToDate: hoursToDate - dailyTargetHours(employee.contractPct) * pastDays.length,
      projectedHours,
      projectedBalance: projectedHours - periodTargetHours,
      weeks: [...daysPerWeek].map(([weekStart, days]) => ({
        weekStart,
        hours: sum(days.map(hoursOn)),
        targetHours: weeklyTargetHours,
      })),
    };
  });
}
