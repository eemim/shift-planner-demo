// Office tasks: what the office has to act on, or should notice, on the simulated today,
// most urgent first. This is the office's to-do list. It adds no rules of its own: each
// task comes from an existing function (next block due, draft, order status, sick report, offer
// cascade), so the list always agrees with the rest of the app.
import type { IsoDate } from './dates';
import { canOfferExtraWork } from './extraWork';
import { volunteersOf, type CascadeStatus } from './offerCascade';
import { orderStatuses } from './orderStatus';
import { planBlockEnd } from './planInput';
import {
  approvedPlans,
  canPlanNextBlock,
  draftPlan,
  isNextBlockDue,
  nextBlockStart,
} from './plans';
import { sickReportsOn, type SickReport } from './sickReport';
import type { AppState, DraftPlan, EmployeeId, OfferRequest, Order, OrderId } from './types';

export type OfficeTask =
  /** A worker called in sick today; their cover requests are tasks of their own. */
  | { kind: 'sick_call'; report: SickReport }
  /** Volunteers accepted; the office approves or rejects them. */
  | { kind: 'offer_awaiting_approval'; request: OfferRequest }
  /** Every group declined a sick cover; the office finds someone by hand. */
  | { kind: 'cover_unfilled'; request: OfferRequest }
  /** The first block, or the next one once it is due. */
  | { kind: 'plan_next_block'; startDate: IsoDate; endDate: IsoDate; firstBlock: boolean }
  /** A draft waits for approval; orders that arrived after it was generated are missing. */
  | { kind: 'approve_draft'; plan: DraftPlan; ordersMissing: Order[] }
  /**
   * An order in a published week, ready to be offered as extra work (again, if unfilled:
   * `lastVolunteers` accepted the last offer, but one alone can't work it).
   */
  | { kind: 'offer_extra_work'; order: Order; lastVolunteers: EmployeeId[] }
  /** An order received today that the next schedule will include; nothing to do yet. */
  | { kind: 'new_order'; order: Order }
  /** Offers are out and workers are still answering. */
  | { kind: 'offer_running'; request: OfferRequest };

function planTasks(state: AppState): OfficeTask[] {
  const draft = draftPlan(state);
  if (draft) {
    const ordersMissing = orderStatuses(state)
      .filter(({ status }) => status.kind === 'missing_from_draft')
      .map(({ order }) => order);
    return [{ kind: 'approve_draft', plan: draft, ordersMissing }];
  }
  const firstBlock = approvedPlans(state).length === 0;
  if (!canPlanNextBlock(state) || (!firstBlock && !isNextBlockDue(state))) return [];
  const startDate = nextBlockStart(state);
  return [{ kind: 'plan_next_block', startDate, endDate: planBlockEnd(startDate), firstBlock }];
}

/** Who accepted the order's last extra-work offer; none if it was never offered. */
function lastVolunteersFor(state: AppState, orderId: OrderId): EmployeeId[] {
  const last = state.offerRequests.findLast(
    (request) => request.subject.kind === 'extra_work' && request.subject.orderId === orderId,
  );
  return last ? volunteersOf(last.cascade) : [];
}

function orderTasks(state: AppState): OfficeTask[] {
  return orderStatuses(state).flatMap(({ order, status }): OfficeTask[] => {
    if (canOfferExtraWork(state, order.id)) {
      return [
        { kind: 'offer_extra_work', order, lastVolunteers: lastVolunteersFor(state, order.id) },
      ];
    }
    if (status.kind === 'pending' && order.orderedAt === state.today) {
      return [{ kind: 'new_order', order }];
    }
    return [];
  });
}

/** Offer requests in one cascade status, oldest first. */
function requestsWithStatus(state: AppState, status: CascadeStatus): OfferRequest[] {
  return state.offerRequests.filter((request) => request.cascade.status === status);
}

/**
 * Today's office tasks, most urgent first: sick calls, approvals, unfilled covers, the
 * schedule, orders, then offers still running.
 *
 * An unfilled sick cover stays a task until its day has passed; after that there is
 * nothing left to cover. An unfilled extra-work order shows as an order to offer again.
 */
export function officeTasks(state: AppState): OfficeTask[] {
  const orders = orderTasks(state);
  return [
    ...sickReportsOn(state, state.today).map((report): OfficeTask => ({
      kind: 'sick_call',
      report,
    })),
    ...requestsWithStatus(state, 'awaiting_approval').map((request): OfficeTask => ({
      kind: 'offer_awaiting_approval',
      request,
    })),
    ...requestsWithStatus(state, 'unfilled')
      .filter(
        (request) => request.subject.kind === 'sick_cover' && request.subject.date >= state.today,
      )
      .map((request): OfficeTask => ({ kind: 'cover_unfilled', request })),
    ...planTasks(state),
    ...orders.filter((task) => task.kind === 'offer_extra_work'),
    ...orders.filter((task) => task.kind === 'new_order'),
    ...requestsWithStatus(state, 'offering').map((request): OfficeTask => ({
      kind: 'offer_running',
      request,
    })),
  ];
}
