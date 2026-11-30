// All user-facing UI strings live here so a Finnish translation can be added in one place.
// Date formatting lives here too, because the date format is part of the language.
import { toUtcMs, weekNumberInPeriod, type IsoDate } from './domain/dates';
import type { DayOffReason } from './domain/planSummary';
import type { ContractPct, Slot } from './domain/types';
import type { InfeasibilityReason } from './solver/infeasibility';

const LOCALE = 'en-GB';

const dateFormat = new Intl.DateTimeFormat(LOCALE, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const shortDateFormat = new Intl.DateTimeFormat(LOCALE, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/** E.g. "Mon 5 Oct 2026". UTC on both sides, so the viewer's time zone can't shift the day. */
export function formatDate(date: IsoDate): string {
  return dateFormat.format(toUtcMs(date)).replace(',', '');
}

/** E.g. "Mon 5 Oct", for column headers. */
export function formatShortDate(date: IsoDate): string {
  return shortDateFormat.format(toUtcMs(date)).replace(',', '');
}

const hoursFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 });
const balanceFormat = new Intl.NumberFormat(LOCALE, {
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});

/** E.g. "80%". */
export function formatContract(contractPct: ContractPct): string {
  return `${String(contractPct)}%`;
}

/** E.g. "37.5". */
export function formatHours(hours: number): string {
  return hoursFormat.format(hours);
}

/** E.g. "+4", "-7.5" or "0": a balance always shows its sign. */
export function formatBalance(hours: number): string {
  return balanceFormat.format(hours);
}

/** E.g. "Weeks 1–3": a plan block in demo weeks, counted from the leveling period start. */
export function formatPlanWeeks(
  periodStart: IsoDate,
  startDate: IsoDate,
  endDate: IsoDate,
): string {
  return `Weeks ${String(weekNumberInPeriod(periodStart, startDate))}–${String(weekNumberInPeriod(periodStart, endDate))}`;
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
  planActions: {
    heading: 'Schedule',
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
  scheduleGrid: {
    empty: 'No schedule yet. Press “Generate schedule” to plan the first three weeks.',
    caption: (weeks: string) => `Schedule for ${weeks}`,
    status: { draft: 'Draft – not approved yet', approved: 'Approved' },
    employee: 'Employee',
    week: (demoWeek: number) => `Week ${String(demoWeek)}`,
    job: (slot: Slot, customerName: string) => `${slot} ${customerName}`,
    partner: (partnerName: string) => `with ${partnerName}`,
    dayOff: {
      weekend: 'Weekend',
      contract: 'Off (contract)',
      leveling: 'Off (leveling)',
      sick: 'Sick',
    } satisfies Record<DayOffReason, string>,
  },
  balancePanel: {
    heading: 'Work-time balance',
    description:
      'Planned hours against the contract target, per week and for the 6-week leveling period. Negative means behind target.',
    employee: 'Employee',
    contract: 'Contract',
    week: (demoWeek: number) => `Week ${String(demoWeek)}`,
    thisWeek: 'this week',
    period: '6 weeks',
    plannedOfTarget: (hours: string, target: string) => `${hours} / ${target}`,
    balanceToDate: 'Balance to date',
    projectedBalance: 'Projected at period end',
  },
} as const;
