// Domain constants: the single source for cleaning hours, slots, contract terms and
// planning periods. Every rule that needs one of these numbers imports it from here.
import type { ContractPct, Slot } from './types';

export const CLEANING_HOURS = 4;

export const SLOTS: readonly Slot[] = ['AM', 'PM'];

export const SLOT_TIMES: Readonly<Record<Slot, { start: string; end: string }>> = {
  AM: { start: '08:00', end: '12:00' },
  PM: { start: '13:00', end: '17:00' },
};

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

/** Plans are generated in non-overlapping blocks of this many weeks, each appended after the last. */
export const PLAN_BLOCK_WEEKS = 3;

/** One-time orders must be placed at least this many days before the cleaning date. */
export const ORDER_MIN_LEAD_DAYS = 7;
