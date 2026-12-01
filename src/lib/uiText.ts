// All user-facing UI strings live here, so the language is changed in one place.
// Date, number and slot formatting live here too, because they are part of the language.
import { LEVELING_PERIOD_WEEKS, ORDER_MIN_LEAD_DAYS, PLAN_BLOCK_WEEKS } from './domain/constants';
import { toUtcMs, weekNumberInPeriod, type IsoDate } from './domain/dates';
import type { CandidatePriority } from './domain/offerCandidates';
import type { CascadeEvent, CascadeStatus, OfferStatus } from './domain/offerCascade';
import type { OrderStatus } from './domain/orderStatus';
import type { DayOffReason } from './domain/planSummary';
import type {
  ContractPct,
  EmployeeId,
  EventLogEntry,
  JobId,
  OfferRequestId,
  Order,
  OrderRejection,
  PlanStatus,
  Slot,
} from './domain/types';
import type { ScheduleViolation } from './domain/validator';
import type { InfeasibilityReason } from './solver/infeasibility';

const LOCALE = 'fi-FI';

// Domain numbers the texts mention, taken from the constants so the texts can't drift.
const LEAD_DAYS = String(ORDER_MIN_LEAD_DAYS);
const PERIOD_WEEKS = String(LEVELING_PERIOD_WEEKS);
const BLOCK_WEEKS = String(PLAN_BLOCK_WEEKS);

const dateFormat = new Intl.DateTimeFormat(LOCALE, {
  weekday: 'short',
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

const shortDateFormat = new Intl.DateTimeFormat(LOCALE, {
  weekday: 'short',
  day: 'numeric',
  month: 'numeric',
  timeZone: 'UTC',
});

/** E.g. "ma 5.10.2026". UTC on both sides, so the viewer's time zone can't shift the day. */
export function formatDate(date: IsoDate): string {
  return dateFormat.format(toUtcMs(date));
}

/** E.g. "ma 5.10.", for column headers. */
export function formatShortDate(date: IsoDate): string {
  return shortDateFormat.format(toUtcMs(date));
}

const slotLabel: Readonly<Record<Slot, string>> = { AM: 'AP', PM: 'IP' };

/** E.g. "AP": aamupäivä (morning) or iltapäivä (afternoon). */
export function formatSlot(slot: Slot): string {
  return slotLabel[slot];
}

const listFormat = new Intl.ListFormat(LOCALE, { type: 'conjunction' });

/** E.g. "Petri, Leena ja Anna". */
export function formatList(items: readonly string[]): string {
  return listFormat.format(items);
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

/** E.g. "37,5". */
export function formatHours(hours: number): string {
  return hoursFormat.format(hours);
}

/** E.g. "+4", "−7,5" or "0": a balance always shows its sign. */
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

const planStatus: Readonly<Record<PlanStatus, string>> = { draft: 'Draft', approved: 'Approved' };

const priorityLabel: Readonly<Record<CandidatePriority, string>> = {
  same_day: 'free in this slot, works the other one',
  behind_target: 'behind target',
  part_time: 'part-time, day off',
  full_time: 'full-time, leveling day off',
};

const orderRejection: Readonly<Record<OrderRejection, string>> = {
  unknown_customer: 'unknown customer',
  weekend: 'weekends are off',
  too_soon: `less than ${LEAD_DAYS} days ahead`,
  already_booked: 'the customer already has a cleaning in that slot',
};

/** The names an event log line needs; `DisplayNames` provides them. */
export interface EventLogNames {
  employee: (employeeId: EmployeeId) => string;
  employeeList: (employeeIds: readonly EmployeeId[]) => string;
  offerRequest: (requestId: OfferRequestId) => string;
  order: (order: Order) => string;
}

function describeCascadeEvent(event: CascadeEvent, names: EventLogNames): string {
  switch (event.kind) {
    case 'group_offered':
      return `group ${String(event.groupIndex + 1)} (${priorityLabel[event.group.priority]}) notified: ${names.employeeList(event.group.employeeIds)}.`;
    case 'offer_accepted':
      return `${names.employee(event.employeeId)} accepted.`;
    case 'offer_declined':
      return `${names.employee(event.employeeId)} declined.`;
    case 'offers_filled':
      return `offers to ${names.employeeList(event.employeeIds)} closed, already taken.`;
    case 'awaiting_approval':
      return `${names.employeeList(event.employeeIds)} awaiting office approval.`;
    case 'acceptances_approved':
      return `the office approved ${names.employeeList(event.employeeIds)}.`;
    case 'acceptances_rejected':
      return `the office rejected ${names.employeeList(event.employeeIds)}.`;
    case 'offers_reopened':
      return `offered again to ${names.employeeList(event.employeeIds)}.`;
    case 'unfilled':
      return event.volunteers.length > 0
        ? `only ${names.employeeList(event.volunteers)} accepted, too few for the shift; the office handles it manually.`
        : 'nobody took the shift; the office handles it manually.';
  }
}

export const strings = {
  appTitle: 'Cleaning shift planner',
  cancel: 'Cancel',
  close: 'Close',
  appSubtitle: 'Demo – schedule planning for a house-cleaning team',
  storageUnavailable:
    'Your browser is blocking local storage, so changes are kept only until you reload the page.',
  clock: {
    label: 'Simulated today',
    calendarWeek: (week: number) => `Week ${String(week)}`,
    plusOneDay: '+1 day',
    plusOneWeek: '+1 week',
    resetDemo: 'Reset demo',
  },
  todo: {
    heading: 'To do',
    empty: 'All caught up. Move the clock forward to see what happens next.',
    label: {
      schedule: 'Schedule',
      sickCall: 'Sick call',
      order: 'One-time order',
      approval: 'Needs your approval',
      unfilled: 'Not covered',
      offering: 'Waiting for workers',
    },
    sickCallTitle: (employee: string) => `${employee} called in sick`,
    sickCallBody: (dates: string, coverRequests: number) =>
      coverRequests === 0
        ? `Off on ${dates}. No published work falls on those days, so no cover is needed.`
        : `Off on ${dates}. Cover offers for ${String(coverRequests)} ${coverRequests === 1 ? 'day' : 'days'} went out to the free workers.`,
    extraWorkTitle: (customer: string) => `Extra work: ${customer}`,
    extraWorkBody: (cleaning: string) =>
      `${cleaning} falls in a published week, so it is offered to the free workers. Two volunteers work it as a pair.`,
    extraWorkLastOffer: (volunteers: string) =>
      `Last offer: only ${volunteers} accepted, one more volunteer was needed. Offering again starts from group 1.`,
    offerExtraWork: 'Offer as extra work',
    undoOfferStep: '↶ Undo last offer step',
    newOrderTitle: (customer: string) => `New order: ${customer}`,
    newOrderBody: (cleaning: string) =>
      `${cleaning}. That week is not planned yet, so the next schedule includes it.`,
  },
  planCard: {
    firstBlockTitle: (weeks: string) => `Plan the first schedule: ${weeks}`,
    firstBlockBody: (from: string, to: string) =>
      `Nothing is planned yet. The solver plans ${from} – ${to} for every employee.`,
    nextBlockTitle: (weeks: string) => `New schedule due: ${weeks}`,
    nextBlockBody: (from: string, to: string) =>
      `Generate ${from} – ${to} now, so workers see their shifts well ahead.`,
    draftTitle: (weeks: string) => `Approve the draft for ${weeks}`,
    draftBody: (version: number, createdAt: string) =>
      `Version ${String(version)}, generated ${createdAt}. Click a day in the schedule to edit it.`,
    generateAgain: 'Generate again',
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
    ordersMissingFromDraft: (orders: string) =>
      `Arrived after this draft was generated: ${orders}. Generate again to include them.`,
  },
  generating: {
    button: 'Generate schedule',
    solving: 'Generating…',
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
          return `${formatDate(reason.date)} ${formatSlot(reason.slot)}: ${String(reason.needed)} workers needed, ${String(reason.available)} available.`;
        case 'not_enough_workdays':
          return `Week of ${formatDate(reason.weekStart)}: ${String(reason.needed)} workdays needed, contracts allow ${String(reason.available)}.`;
        case 'unknown':
          return 'No single cause found; the rules together leave no valid schedule.';
      }
    },
  },
  views: {
    label: 'Views',
    schedule: 'Schedule',
    balances: 'Balances',
    orders: 'Orders',
  },
  scheduleView: {
    empty: `No schedule yet. Generate the first ${BLOCK_WEEKS} weeks from the To-do column.`,
    status: planStatus,
    approvedInfo: (approvedAt: string) =>
      `Published on ${approvedAt}. Only an approved cover or extra work changes it now.`,
    draftInfo: (version: number, createdAt: string) =>
      `Version ${String(version)}, generated ${createdAt}. Click a day to swap a worker or move a job.`,
    generateEarly: (weeks: string) => `Generate ${weeks} now`,
    periodPlanned: `All ${PERIOD_WEEKS} weeks of the leveling period are planned. The demo covers one period, so there is nothing more to generate.`,
    tabsLabel: 'Plan blocks',
    weekNavLabel: 'Week',
    previousWeek: 'Previous week',
    nextWeek: 'Next week',
    weekDates: (from: string, to: string) => `${from} – ${to}`,
    today: 'Today',
    employee: 'Employee',
    hoursThisWeek: (hours: string) => `${hours} h this week`,
    slotTime: (start: string, end: string) => `${start}–${end}`,
    partner: (partnerName: string) => `with ${partnerName}`,
    partnerSick: (partnerName: string) => `with ${partnerName} (sick, cover needed)`,
    off: 'Off',
    dayOff: {
      weekend: 'weekend',
      contract: 'contract',
      leveling: 'leveling',
      sick: 'Sick',
    } satisfies Record<DayOffReason, string>,
    legend: {
      contracts: 'Contracts:',
      slots: (am: string, pm: string) =>
        `Slots: ${formatSlot('AM')} ${am}, ${formatSlot('PM')} ${pm}`,
      pairs: 'Same colour on a day: the two workers clean together.',
      offDays: `Off (contract): the contract’s days off. Off (leveling): extra days off so the ${PERIOD_WEEKS}-week total meets the target.`,
    },
  },

  editDialog: {
    kicker: 'Edit the draft',
    title: (employeeName: string, date: string) => `${employeeName} on ${date}`,
    current: 'Now',
    swapHeading: 'Swap with another worker',
    swapHelp:
      'The two workers trade places for the whole day. If the other worker is off, they take over this day.',
    swapWith: 'Swap with',
    swapOption: (name: string, partnerName: string | null) =>
      partnerName === null ? `${name} – off this day` : `${name} – works with ${partnerName}`,
    moveHeading: 'Move a job to another pair',
    moveHelp: 'The job goes to a pair already working that day.',
    moveJob: (jobLabel: string) => `Move ${jobLabel} to`,
    choose: 'Choose…',
    pair: (firstName: string, secondName: string) => `${firstName} & ${secondName}`,
    result: 'Result',
    swapSummary: (employeeName: string, otherName: string, date: string) =>
      `${employeeName} and ${otherName} trade places on ${date}.`,
    moveSummary: (jobLabel: string, pairLabel: string) => `${jobLabel} moves to ${pairLabel}.`,
    noRuleBroken: 'This change breaks no hard rule.',
    rulesBroken: 'After this change, the draft breaks these hard rules:',
    apply: 'Apply',
    applyAnyway: 'Apply anyway',
  },

  jobLabel: (customerName: string, date: string, slot: Slot) =>
    `${customerName} ${date} ${formatSlot(slot)}`,
  offerRequestTitle: {
    sickCover: (absentWorker: string, date: string) => `Cover for ${absentWorker}, ${date}`,
    extraWork: (customers: string, date: string) => `Extra work for ${customers}, ${date}`,
  },
  violations: {
    describe: (
      violation: ScheduleViolation,
      employeeName: (employeeId: EmployeeId) => string,
      jobLabel: (jobId: JobId) => string,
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
          return `${employeeName(violation.employeeId)} has two cleanings on ${formatShortDate(violation.date)} ${formatSlot(violation.slot)}.`;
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
    description: `Orders must come at least ${LEAD_DAYS} days ahead. An order for a week not planned yet joins the next schedule; one for a published week is offered to free workers as extra work.`,
    empty: 'No one-time orders yet. They arrive as the simulated days pass.',
    customer: 'Customer',
    cleaning: 'Cleaning',
    received: 'Received',
    status: 'Status',
    cleaningTime: (date: string, slot: Slot) => `${date} ${formatSlot(slot)}`,
    new: 'New',
    offered: {
      chip: 'Offered as extra work',
      help: 'Waiting for volunteers – see To do.',
    },
    statusChip: (status: OrderStatus): string => {
      switch (status.kind) {
        case 'pending':
          return 'Pending';
        case 'planned':
          return status.planStatus === 'draft' ? 'Planned in the draft' : 'Published';
        case 'missing_from_draft':
          return 'Missing from the draft';
        case 'extra_work':
          return 'Extra work';
      }
    },
    statusHelp: (status: OrderStatus): string => {
      switch (status.kind) {
        case 'pending':
          return 'The next schedule includes it.';
        case 'planned':
          return status.planStatus === 'draft'
            ? 'Assigned in the draft, waiting for approval.'
            : 'Assigned in the published schedule.';
        case 'missing_from_draft':
          return 'Arrived after the draft was generated – generate again to include it.';
        case 'extra_work':
          return 'Falls in a published week – offer it as extra work from To do.';
      }
    },
  },

  offerCard: {
    status: (status: CascadeStatus, groupNumber: number, volunteers: string): string => {
      switch (status) {
        case 'offering':
          return `Offered to group ${String(groupNumber)}, waiting for answers.`;
        case 'awaiting_approval':
          return `${volunteers} accepted. Waiting for your approval.`;
        case 'approved':
          return `Approved: ${volunteers} took the shift. The schedule and balances are updated.`;
        case 'unfilled':
          return volunteers
            ? `Only ${volunteers} accepted, one more volunteer was needed. Please arrange it manually or offer it again.`
            : 'Nobody took the shift. Please arrange it manually.';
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
    simulated: 'Worker replies are simulated here: answer for each worker as if from their phone.',
    accepts: 'Accepts',
    declines: 'Declines',
    acceptsLabel: (employee: string) => `${employee} accepts`,
    declinesLabel: (employee: string) => `${employee} declines`,
    closedHeading: (count: number) => `Closed offers (${String(count)})`,
    noWarnings: 'Approving breaks no hard rule.',
    warnings: 'Approving would break these hard rules:',
    approve: 'Approve',
    approveAnyway: 'Approve anyway',
    reject: 'Reject',
  },
  eventLog: {
    heading: 'Event log',
    open: (count: number) => `Event log (${String(count)})`,
    order: 'Newest day first; within a day, in the order it happened.',
    empty: 'Nothing has happened yet. Orders, sick calls and offers are logged here.',
    describe: (entry: EventLogEntry, names: EventLogNames): string => {
      switch (entry.kind) {
        case 'order_received':
          return `New one-time order: ${names.order(entry.order)}.`;
        case 'order_rejected':
          return `Order rejected: ${names.order(entry.order)}, ${orderRejection[entry.reason]}.`;
        case 'sick_reported':
          return `${names.employee(entry.employeeId)} called in sick for ${entry.dates.map(formatShortDate).join(', ')}.`;
        case 'offer_progress':
          return `${names.offerRequest(entry.requestId)}: ${describeCascadeEvent(entry.event, names)}`;
      }
    },
  },

  balancePanel: {
    heading: 'Work-time balance',
    description: `Planned hours against the contract target, per week and for the ${PERIOD_WEEKS}-week leveling period. Days are 8 hours, so single weeks can’t match the target; the solver levels the hours over the period.`,
    employee: 'Employee',
    thisWeek: 'this week',
    period: `${PERIOD_WEEKS} weeks`,
    ofTarget: (target: string) => `/ ${target}`,
    balanceToDate: 'Balance to date',
    projectedBalance: 'Projected at period end',
    legend: {
      toDate: 'Balance to date: hours worked before today minus the target so far.',
      projected: `Projected: hours worked plus the approved and draft schedule, minus the ${PERIOD_WEEKS}-week target. Red is behind target.`,
    },
  },
} as const;
