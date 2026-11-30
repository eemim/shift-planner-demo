// Planning input: everything the solver needs to plan one 3-week block, gathered from the
// app state. This is the boundary between the app and the solver, so it holds plain data
// only and the solver never reads the app state itself.
import { calculateBalances, dailyTargetHours } from './balance';
import { PLAN_BLOCK_WEEKS } from './constants';
import { addDays, workdaysInRange, type IsoDate } from './dates';
import { generateJobs } from './jobs';
import type { Absence, Assignment, Customer, Employee, Job, Order } from './types';

export interface PlanEmployee extends Employee {
  /**
   * Hours the block should give this employee: the prorated target of the block's
   * workdays, minus the balance the employee already has when the block starts.
   */
  targetHours: number;
}

export interface PlanInput {
  /** Monday of the block's first week. */
  startDate: IsoDate;
  /** Sunday of the block's last week. */
  endDate: IsoDate;
  workdays: IsoDate[];
  employees: PlanEmployee[];
  /** Every job in the block; the solver must give each one a pair. */
  jobs: Job[];
  /** Absences inside the block. */
  absences: Absence[];
}

/** The part of the app state that planning reads. */
export interface PlanningState {
  periodStart: IsoDate;
  employees: readonly Employee[];
  customers: readonly Customer[];
  orders: readonly Order[];
  approvedAssignments: readonly Assignment[];
  absences: readonly Absence[];
}

/** The Sunday that ends the block starting on Monday `startDate`. */
export function planBlockEnd(startDate: IsoDate): IsoDate {
  return addDays(startDate, PLAN_BLOCK_WEEKS * 7 - 1);
}

/**
 * The input for planning the block that starts on `startDate` (a Monday). The block is
 * assumed to lie inside the leveling period, and earlier blocks to be approved: they
 * count towards each employee's balance and are not planned again.
 */
export function buildPlanInput(state: PlanningState, startDate: IsoDate): PlanInput {
  const endDate = planBlockEnd(startDate);
  const workdays = workdaysInRange(startDate, endDate);
  const jobsBeforeBlock = generateJobs(
    state.customers,
    state.orders,
    state.periodStart,
    addDays(startDate, -1),
  );
  // Seen from the block's first day, everything approved before it counts as done.
  const balances = calculateBalances({
    periodStart: state.periodStart,
    today: startDate,
    employees: state.employees,
    jobs: jobsBeforeBlock,
    approvedAssignments: state.approvedAssignments,
    draftAssignments: [],
    absences: state.absences,
  });

  return {
    startDate,
    endDate,
    workdays,
    employees: state.employees.map((employee, index) => ({
      ...employee,
      targetHours:
        dailyTargetHours(employee.contractPct) * workdays.length -
        (balances[index]?.balanceToDate ?? 0),
    })),
    jobs: generateJobs(state.customers, state.orders, startDate, endDate),
    absences: state.absences.filter(
      (absence) => absence.date >= startDate && absence.date <= endDate,
    ),
  };
}
