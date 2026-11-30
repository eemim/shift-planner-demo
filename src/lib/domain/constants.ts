// Domain constants: the single source for the numbers in the domain rules (hours, slots,
// contracts, the leveling period, plan blocks, the order lead time). Every rule that
// needs one of these numbers imports it from here; constants are added when a rule first
// needs them.
import type { ContractPct, Slot, Weekday } from './types';

export const CLEANING_HOURS = 4;

export const SLOTS: readonly Slot[] = ['AM', 'PM'];

/** Mon–Fri. Weekly contract targets are prorated per workday over this many days. */
export const WORKDAYS_PER_WEEK = 5;

export interface ContractTerms {
  weeklyTargetHours: number;
  /** Hard cap on working days per ISO week. */
  maxWorkdaysPerWeek: number;
}

export const CONTRACTS: Readonly<Record<ContractPct, ContractTerms>> = {
  100: { weeklyTargetHours: 37.5, maxWorkdaysPerWeek: 5 },
  80: { weeklyTargetHours: 30, maxWorkdaysPerWeek: 4 },
  60: { weeklyTargetHours: 22.5, maxWorkdaysPerWeek: 3 },
};

/** Hours are levelled over this many weeks, because 8 h days can't hit weekly targets exactly. */
export const LEVELING_PERIOD_WEEKS = 6;

/** Every generated plan covers this many whole weeks, starting on a Monday. */
export const PLAN_BLOCK_WEEKS = 3;

/**
 * From this day of the running block (Thursday of its 2nd week) the office is reminded to
 * generate the next block, so workers always see their schedule well ahead.
 */
export const SCHEDULE_REMINDER_DAY: Readonly<{ week: number; weekday: Weekday }> = {
  week: 2,
  weekday: 4,
};

/** One-time orders must be placed at least this many days before the cleaning date. */
export const ORDER_MIN_LEAD_DAYS = 7;
