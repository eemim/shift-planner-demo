// All user-facing UI strings live here so a Finnish translation can be added in one place.
// Date formatting lives here too, because the date format is part of the language.
import type { IsoDate } from './domain/dates';
import type { Slot } from './domain/types';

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
  return dateFormat.format(Date.parse(`${date}T00:00:00Z`)).replace(',', '');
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
  solverCheck: {
    heading: 'Solver check',
    description: 'Solves a small test problem with HiGHS in a Web Worker.',
    runButton: 'Run test solve',
    running: 'Solving…',
    optimal: 'Optimal solution found',
    feasible: 'Feasible solution found (time limit reached)',
    infeasible: 'The problem has no solution',
    failed: 'Solver failed',
    objective: 'Objective value',
    variables: 'Variables',
  },
} as const;
