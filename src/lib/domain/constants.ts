// Domain constants: the single source for the numbers in the domain rules (hours, slots,
// contracts, the leveling period, plan blocks, the order lead time). Every rule that
// needs one of these numbers imports it from here; constants are added when a rule first
// needs them.
import type { ContractPct, OfferSubject, Slot, Weekday } from './types';

export const CLEANING_HOURS = 4;

export const SLOTS: readonly Slot[] = ['AM', 'PM'];

/** Clock times of the slots; the hour between them covers lunch and travel. */
export const SLOT_TIMES: Readonly<Record<Slot, { start: string; end: string }>> = {
  AM: { start: '08:00', end: '12:00' },
  PM: { start: '13:00', end: '17:00' },
};

/** Mon–Fri. Weekly contract targets are prorated per workday over this many days. */
export const WORKDAYS_PER_WEEK = 5;

export interface ContractTerms {
  weeklyTargetHours: number;
  /** Hard cap on working days per ISO week. */
  maxWorkdaysPerWeek: number;
}

/** Every contract, largest first: the order the UI lists them in. */
export const CONTRACT_PCTS: readonly ContractPct[] = [100, 80, 60];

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

/** A sick report covers this many workdays, starting on the day it is made. */
export const SICK_REPORT_WORKDAYS = 3;

/**
 * Volunteers an offer request needs: a sick worker's partner keeps the jobs, so one
 * replacement; an extra-work job needs a whole pair.
 */
export const OFFER_PLACES: Readonly<Record<OfferSubject['kind'], number>> = {
  sick_cover: 1,
  extra_work: 2,
};
