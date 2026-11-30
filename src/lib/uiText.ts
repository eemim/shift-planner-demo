// All user-facing UI strings live here so a Finnish translation can be added in one place.
// Date formatting lives here too, because the date format is part of the language.
import { toUtcMs, weekNumberInPeriod, type IsoDate } from './domain/dates';
import type { CandidatePriority } from './domain/offerCandidates';
import type { CascadeStatus, OfferStatus } from './domain/offerCascade';
import type { OrderStatus } from './domain/orderStatus';
import type { DayOffReason } from './domain/planSummary';
import type { ContractPct, PlanStatus, Slot } from './domain/types';
import type { ScheduleViolation } from './domain/validator';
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

/** E.g. "Week 2": the demo week of `date`, counted from the leveling period start. */
export function formatDemoWeek(periodStart: IsoDate, date: IsoDate): string {
  return `Week ${String(weekNumberInPeriod(periodStart, date))}`;
}

/** E.g. "Weeks 1–3": a plan block in demo weeks, counted from the leveling period start. */
export function formatPlanWeeks(
  periodStart: IsoDate,
  startDate: IsoDate,
  endDate: IsoDate,
): string {
  return `Weeks ${String(weekNumberInPeriod(periodStart, startDate))}–${String(weekNumberInPeriod(periodStart, endDate))}`;
}

const tabStatus: Readonly<Record<PlanStatus, string>> = { draft: 'draft', approved: 'approved' };

const priorityLabel: Readonly<Record<CandidatePriority, string>> = {
  behind_target: 'behind target',
  part_time: 'part-time, day off',
  full_time: 'full-time, leveling day off',
};

export const strings = {
  appTitle: 'Cleaning shift planner',
  cancel: 'Cancel',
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
    reminder: (firstWeek: number, lastWeek: number) =>
      `New schedule due: generate the schedule for weeks ${String(firstWeek)} to ${String(lastWeek)}, so workers see their shifts well ahead.`,
    reminderDraftWaiting: (firstWeek: number, lastWeek: number) =>
      `New schedule due: the draft for weeks ${String(firstWeek)} to ${String(lastWeek)} is waiting for approval.`,
    periodPlanned:
      'Every week of the 6-week leveling period is planned. The demo covers one period, so there is nothing more to generate.',
    generate: 'Generate schedule',
    solving: 'Generating…',
    approve: 'Approve',
    draftViolations: (count: number) =>
      count === 1
        ? 'This draft breaks 1 hard rule:'
        : `This draft breaks ${String(count)} hard rules:`,
    confirmApprove: 'Approve the draft even though it breaks these rules?',
    approveAnyway: 'Approve anyway',
    confirmRegenerate:
      'The draft has manual edits. Generating again replaces the draft and discards them.',
    regenerateAnyway: 'Replace the draft',
    orderMissingFromDraft: (weeks: string) =>
      `A new order arrived for ${weeks} after this draft was generated. Generate again to include it.`,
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
    tabsLabel: 'Plan blocks',
    tab: (weeks: string, status: PlanStatus) => `${weeks} · ${tabStatus[status]}`,
    employee: 'Employee',
    job: (slot: Slot, customerName: string) => `${slot} ${customerName}`,
    partner: (partnerName: string) => `with ${partnerName}`,
    dayOff: {
      weekend: 'Weekend',
      contract: 'Off (contract)',
      leveling: 'Off (leveling)',
      sick: 'Sick',
    } satisfies Record<DayOffReason, string>,
  },
  editDialog: {
    title: (employeeName: string, date: string) => `${employeeName} on ${date}`,
    hint: 'Click a day in the draft to change it.',
    swapHeading: 'Swap with another worker',
    swapHelp:
      'The two workers trade places for the whole day. If the other worker is off, they take over this day.',
    swapWith: 'Swap with',
    moveHeading: 'Move a job to another pair',
    moveJob: (jobLabel: string) => `Move ${jobLabel} to`,
    choose: 'Choose…',
    pair: (firstName: string, secondName: string) => `${firstName} & ${secondName}`,
    noRuleBroken: 'This change breaks no hard rule.',
    rulesBroken: 'After this change, the draft breaks these hard rules:',
    apply: 'Apply',
    applyAnyway: 'Apply anyway',
  },
  jobLabel: (customerName: string, date: string, slot: Slot) => `${customerName} ${date} ${slot}`,
  violations: {
    describe: (
      violation: ScheduleViolation,
      employeeName: (employeeId: string) => string,
      jobLabel: (jobId: string) => string,
    ): string => {
      switch (violation.rule) {
        case 'job_unassigned':
          return `${jobLabel(violation.jobId)} has no pair.`;
        case 'job_assigned_twice':
          return `${jobLabel(violation.jobId)} is assigned to more than one pair.`;
        case 'unknown_job':
          return `An assignment refers to a job outside this plan (${violation.jobId}).`;
        case 'unknown_worker':
          return `${jobLabel(violation.jobId)} is assigned to an unknown worker (${violation.employeeId}).`;
        case 'same_worker_twice':
          return `${jobLabel(violation.jobId)}: ${employeeName(violation.employeeId)} is both members of the pair.`;
        case 'worker_double_booked':
          return `${employeeName(violation.employeeId)} has two cleanings on ${formatShortDate(violation.date)} ${violation.slot}.`;
        case 'pair_split':
          return `${employeeName(violation.employeeId)} has more than one partner on ${formatShortDate(violation.date)}; a pair stays together all day.`;
        case 'absent_worker_assigned':
          return `${employeeName(violation.employeeId)} is absent on ${formatShortDate(violation.date)} but has work.`;
        case 'weekly_cap_exceeded':
          return `${employeeName(violation.employeeId)} works ${String(violation.workdays)} days in the week of ${formatShortDate(violation.weekStart)}; the contract allows ${String(violation.cap)}.`;
      }
    },
  },
  ordersPanel: {
    heading: 'One-time orders',
    empty: 'No one-time orders yet. They arrive as the simulated days pass.',
    customer: 'Customer',
    cleaning: 'Cleaning',
    received: 'Received',
    status: 'Status',
    cleaningTime: (date: string, slot: Slot) => `${date} ${slot}`,
    new: 'New',
    offerExtraWork: 'Offer as extra work',
    extraWorkOffered: 'Offered as extra work – see “Replacements and extra work”',
    statusLabel: (status: OrderStatus): string => {
      switch (status.kind) {
        case 'pending':
          return 'Pending – included in the next schedule';
        case 'planned':
          return status.planStatus === 'draft' ? 'Planned in the draft' : 'Planned and published';
        case 'missing_from_draft':
          return 'Not in the draft yet – generate again to include it';
        case 'extra_work':
          return 'Falls in a published week – to be offered as extra work';
      }
    },
  },
  offerPanel: {
    heading: 'Replacements and extra work',
    empty:
      'Sick-cover requests and extra-work offers appear here, with each priority group and how its workers answered.',
    sickCoverTitle: (absentWorker: string, date: string) => `Cover for ${absentWorker}, ${date}`,
    extraWorkTitle: (customers: string, date: string) => `Extra work for ${customers}, ${date}`,
    status: (status: CascadeStatus, groupNumber: number, volunteers: string): string => {
      switch (status) {
        case 'offering':
          return `Offered to group ${String(groupNumber)}, waiting for answers.`;
        case 'awaiting_approval':
          return `${volunteers} accepted. Waiting for your approval.`;
        case 'approved':
          return `Approved: ${volunteers} took the shift. The schedule and balances are updated.`;
        case 'unfilled':
          return 'Nobody took the shift. Please arrange it manually.';
      }
    },
    placesTaken: (taken: number, places: number) =>
      `${String(taken)} of ${String(places)} places taken.`,
    group: (groupNumber: number, priority: CandidatePriority) =>
      `Group ${String(groupNumber)}: ${priorityLabel[priority]}`,
    offerStatus: {
      pending: 'offered',
      accepted: 'accepted',
      declined: 'declined',
      filled: 'already taken',
      rejected: 'rejected by the office',
    } satisfies Record<OfferStatus, string>,
    notOffered: 'not offered yet',
    noWarnings: 'Approving breaks no hard rule.',
    warnings: 'Approving would break these hard rules:',
    approve: 'Approve',
    approveAnyway: 'Approve anyway',
    reject: 'Reject',
    listSeparator: ' and ',
  },
  inbox: {
    heading: 'Inbox',
    viewAs: 'View as',
    viewAsHelp:
      'The demo stands in for everyone’s phone: switch to a worker to read their messages and answer offers.',
    office: 'Office',
    option: (name: string, openOffers: number) =>
      openOffers === 0
        ? name
        : `${name} (${String(openOffers)} open ${openOffers === 1 ? 'offer' : 'offers'})`,
    openOffers: 'Open offers',
    accept: 'Accept',
    decline: 'Decline',
    messages: 'Messages',
    empty: 'No messages yet.',
  },
  balancePanel: {
    heading: 'Work-time balance',
    description:
      'Planned hours against the contract target, per week and for the 6-week leveling period. Negative means behind target.',
    employee: 'Employee',
    contract: 'Contract',
    thisWeek: 'this week',
    period: '6 weeks',
    plannedOfTarget: (hours: string, target: string) => `${hours} / ${target}`,
    balanceToDate: 'Balance to date',
    projectedBalance: 'Projected at period end',
  },
} as const;
