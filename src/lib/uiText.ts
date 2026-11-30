// All user-facing UI strings live here so a Finnish translation can be added in one place.
// Date formatting lives here too, because the date format is part of the language.
import { toUtcMs, type IsoDate } from './domain/dates';
import type { Slot } from './domain/types';
import type { InfeasibilityReason } from './solver/infeasibility';

const LOCALE = 'en-GB';

const dateFormat = new Intl.DateTimeFormat(LOCALE, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** E.g. "Mon 5 Oct 2026". UTC on both sides, so the viewer's time zone can't shift the day. */
export function formatDate(date: IsoDate): string {
  return dateFormat.format(toUtcMs(date)).replace(',', '');
}

export const strings = {
  appTitle: 'Cleaning shift planner',
  appSubtitle: 'Demo – schedule planning for a house-cleaning team',
  storageUnavailable:
    'Your browser is blocking local storage, so changes are kept only until you reload the page.',
  clock: {
    label: 'Simulated today',
    week: (demoWeek: number, isoWeek: number) =>
      `Week ${String(demoWeek)} (ISO week ${String(isoWeek)})`,
    plusOneDay: '+1 day',
    plusOneWeek: '+1 week',
    resetDemo: 'Reset demo',
  },
  demoData: {
    heading: 'Demo data',
    employees: 'Employees',
    customers: 'Customers',
    cleaningsThisWeek: 'Cleanings this week',
    pendingOrders: 'Pending one-time orders',
    noPendingOrders: 'No one-time orders yet.',
    order: (customerName: string, date: string, slot: Slot, orderedAt: string) =>
      `${customerName}: ${date} ${slot} (ordered ${orderedAt})`,
  },
  planActions: {
    heading: 'Schedule',
    weeks: (firstWeek: number, lastWeek: number) =>
      `Weeks ${String(firstWeek)}–${String(lastWeek)}`,
    nextBlock: (weeks: string, from: string, to: string) =>
      `Next to plan: ${weeks} (${from} – ${to}).`,
    draft: (weeks: string, version: number, createdAt: string) =>
      `Draft for ${weeks} (version ${String(version)}, generated ${createdAt}), waiting for approval.`,
    approved: (weeks: string, approvedAt: string) => `${weeks} approved on ${approvedAt}.`,
    generate: 'Generate schedule',
    solving: 'Generating…',
    approve: 'Approve',
    outcome: {
      planned: 'A new draft was generated.',
      plannedNotProven:
        'A new draft was generated. The time limit stopped the search, so a slightly better plan may exist.',
      infeasible: 'No valid schedule exists for this block:',
      invalid:
        'The solver returned a schedule that breaks a hard rule, so it was not stored. Please report this.',
      failed: (reason: string) => `The solver failed: ${reason}`,
      outdated: 'The demo changed while the schedule was being generated. Please generate again.',
    },
    infeasibilityReason: (reason: InfeasibilityReason): string => {
      switch (reason.kind) {
        case 'not_enough_workers':
          return `${formatDate(reason.date)} ${reason.slot}: ${String(reason.needed)} workers needed, ${String(reason.available)} available.`;
        case 'not_enough_workdays':
          return `Week of ${formatDate(reason.weekStart)}: ${String(reason.needed)} workdays needed, contracts allow ${String(reason.available)}.`;
        case 'unknown':
          return 'No single cause found; the rules together leave no valid schedule.';
      }
    },
  },
} as const;
