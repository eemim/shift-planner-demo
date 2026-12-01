// Extra work: a one-time order that falls in an already published week. The solver never
// sees it, because published weeks are not planned again; instead the office offers it
// to free workers, and two volunteers work it as a pair. If nobody takes it, the office
// handles it by hand.
import { jobId } from './jobs';
import { openOfferRequest } from './offerRequests';
import { orderStatuses } from './orderStatus';
import type { AppState, OrderId } from './types';

/**
 * Whether the office can offer the order as extra work: it falls in a published week, has
 * no pair yet, and no offer for it is running or waiting for approval. An unfilled offer
 * may be tried again.
 */
export function canOfferExtraWork(state: AppState, orderId: OrderId): boolean {
  const status = orderStatuses(state).find(({ order }) => order.id === orderId)?.status;
  const offered = state.offerRequests.some(
    (request) =>
      request.subject.kind === 'extra_work' &&
      request.subject.orderId === orderId &&
      request.cascade.status !== 'unfilled',
  );
  return status?.kind === 'extra_work' && !offered;
}

/** Opens an offer request for the order's cleaning; it needs two volunteers. */
export function offerExtraWork(state: AppState, orderId: OrderId): AppState {
  const order = state.orders.find((candidate) => candidate.id === orderId);
  if (!order || !canOfferExtraWork(state, orderId)) {
    throw new Error(`Order ${orderId} cannot be offered as extra work.`);
  }
  return openOfferRequest(state, {
    kind: 'extra_work',
    date: order.date,
    jobIds: [jobId(order.customerId, order.date, order.slot)],
    orderId,
  });
}
