// Order status: where each one-time order stands in the planning flow, so the office can
// see which orders still wait for a schedule and which need handling by hand.
//
// An order is planned by the solver only when its block is generated. An order that
// arrives for an already published week is never given to the solver: it becomes extra
// work, offered to free workers. One that arrives for a drafted week joins the draft
// only when the draft is generated again.
import { jobId } from './jobs';
import { planCovering } from './plans';
import type { AppState, Order, PlanId, PlanStatus } from './types';

export type OrderStatus =
  /** No plan covers the order's date yet; the next generated block includes it. */
  | { kind: 'pending' }
  | { kind: 'planned'; planId: PlanId; planStatus: PlanStatus }
  /** The order arrived after the draft covering its date was generated. */
  | { kind: 'missing_from_draft'; planId: PlanId }
  /** The order falls in a published week, so it needs volunteers instead of the solver. */
  | { kind: 'extra_work'; planId: PlanId };

export interface OrderWithStatus {
  order: Order;
  status: OrderStatus;
}

function statusOf(state: AppState, order: Order): OrderStatus {
  const plan = planCovering(state, order.date);
  if (!plan) return { kind: 'pending' };
  const orderJobId = jobId(order.customerId, order.date, order.slot);
  const assigned = state.assignments.some(
    (assignment) => assignment.planId === plan.id && assignment.jobId === orderJobId,
  );
  if (assigned) return { kind: 'planned', planId: plan.id, planStatus: plan.status };
  return plan.status === 'draft'
    ? { kind: 'missing_from_draft', planId: plan.id }
    : { kind: 'extra_work', planId: plan.id };
}

/** Every one-time order with its status, in the order the orders were received. */
export function orderStatuses(state: AppState): OrderWithStatus[] {
  return state.orders.map((order) => ({ order, status: statusOf(state, order) }));
}
