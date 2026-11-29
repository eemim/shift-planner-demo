// One-time orders: checks the booking rules and adds accepted orders to the state.
// Orders are not checked against the published plan here: an order beyond it stays
// pending, and one inside it becomes an extra-work offer (handled elsewhere).
import { ORDER_MIN_LEAD_DAYS } from './constants';
import { daysBetween, isWorkday } from './dates';
import { generateJobs, jobId } from './jobs';
import type { Customer, Order } from './types';

/** The part of the app state that order booking reads and updates. */
export interface OrderBook {
  customers: readonly Customer[];
  orders: readonly Order[];
}

export type OrderRejection =
  | 'unknown_customer'
  | 'weekend'
  | 'too_soon'
  /** The customer already has a cleaning in that slot, from a subscription or an order. */
  | 'already_booked';

export type PlaceOrderResult<State extends OrderBook> =
  { accepted: true; state: State } | { accepted: false; reason: OrderRejection };

function isAlreadyBooked(book: OrderBook, order: Order): boolean {
  const requestedJobId = jobId(order.customerId, order.date, order.slot);
  return generateJobs(book.customers, book.orders, order.date, order.date).some(
    (job) => job.id === requestedJobId,
  );
}

/** The first booking rule the order breaks, or null when it can be accepted. */
export function validateOrder(book: OrderBook, order: Order): OrderRejection | null {
  if (!book.customers.some((customer) => customer.id === order.customerId)) {
    return 'unknown_customer';
  }
  if (!isWorkday(order.date)) return 'weekend';
  if (daysBetween(order.orderedAt, order.date) < ORDER_MIN_LEAD_DAYS) return 'too_soon';
  if (isAlreadyBooked(book, order)) return 'already_booked';
  return null;
}

export function placeOrder<State extends OrderBook>(
  state: State,
  order: Order,
): PlaceOrderResult<State> {
  const rejection = validateOrder(state, order);
  if (rejection) return { accepted: false, reason: rejection };
  return { accepted: true, state: { ...state, orders: [...state.orders, order] } };
}
