// Date utilities: the single place for calendar arithmetic.
// Dates are 'YYYY-MM-DD' strings so they survive JSON unchanged and sort correctly as text.
// All arithmetic is done in UTC so daylight saving time can never shift a date.
// Nothing here reads the real clock: "today" always comes from the simulated clock.

import type { Weekday } from './types';

/** A calendar date in 'YYYY-MM-DD' form. */
export type IsoDate = string;

const MS_PER_DAY = 86_400_000;

/** Midnight UTC of the date, in milliseconds; for display formatting with Intl. */
export function toUtcMs(date: IsoDate): number {
  return Date.parse(`${date}T00:00:00Z`);
}

function fromUtcMs(ms: number): IsoDate {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return fromUtcMs(toUtcMs(date) + days * MS_PER_DAY);
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  return (toUtcMs(to) - toUtcMs(from)) / MS_PER_DAY;
}

/** 1 = Monday … 7 = Sunday. */
export function isoWeekday(date: IsoDate): number {
  return new Date(toUtcMs(date)).getUTCDay() || 7;
}

/** Workdays are Monday to Friday; public holidays are out of scope. */
export function isWorkday(date: IsoDate): boolean {
  return isoWeekday(date) <= 5;
}

/** The first workday after `date`, so Friday → Monday. */
export function nextWorkday(date: IsoDate): IsoDate {
  let candidate = addDays(date, 1);
  while (!isWorkday(candidate)) candidate = addDays(candidate, 1);
  return candidate;
}

/** The first `count` workdays from `date` on, `date` included when it is a workday. */
export function workdaysFrom(date: IsoDate, count: number): IsoDate[] {
  const workdays: IsoDate[] = [];
  for (
    let workday = isWorkday(date) ? date : nextWorkday(date);
    workdays.length < count;
    workday = nextWorkday(workday)
  ) {
    workdays.push(workday);
  }
  return workdays;
}

export function mondayOf(date: IsoDate): IsoDate {
  return addDays(date, 1 - isoWeekday(date));
}

/** Week 1, 2, 3, … counted from the Monday that starts the leveling period. */
export function weekNumberInPeriod(periodStart: IsoDate, date: IsoDate): number {
  return Math.floor(daysBetween(mondayOf(periodStart), date) / 7) + 1;
}

/** ISO 8601 week number. Biweekly customers are scheduled by its parity (odd/even). */
export function isoWeekNumber(date: IsoDate): number {
  // An ISO week belongs to the year that contains its Thursday.
  const thursdayMs = toUtcMs(addDays(date, 4 - isoWeekday(date)));
  const yearStartMs = Date.UTC(new Date(thursdayMs).getUTCFullYear(), 0, 1);
  return Math.floor((thursdayMs - yearStartMs) / MS_PER_DAY / 7) + 1;
}

/** All workdays from `from` to `to`, both inclusive. */
export function workdaysInRange(from: IsoDate, to: IsoDate): IsoDate[] {
  const workdays: IsoDate[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    if (isWorkday(date)) workdays.push(date);
  }
  return workdays;
}

/** The weekday of week 1, 2, 3, … counted from the Monday `firstMonday`. */
export function dayInWeek(firstMonday: IsoDate, week: number, weekday: Weekday): IsoDate {
  return addDays(firstMonday, (week - 1) * 7 + (weekday - 1));
}
