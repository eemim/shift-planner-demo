// Job generation: turns customer subscriptions and one-time orders into jobs, i.e.
// concrete cleanings on a date and slot, for a date range.
import { SLOTS } from './constants';
import { isoWeekday, isoWeekNumber, workdaysInRange, type IsoDate } from './dates';
import type {
  Customer,
  CustomerId,
  Job,
  JobId,
  Order,
  Slot,
  SubscriptionCustomer,
  WeekParity,
} from './types';

/**
 * Job IDs are derived from the customer, date and slot, so regenerating jobs for the
 * same range always yields the same IDs and plans can refer to them reliably.
 */
export function jobId(customerId: CustomerId, date: IsoDate, slot: Slot): JobId {
  return `${customerId}:${date}:${slot}`;
}

function isSubscriptionCustomer(customer: Customer): customer is SubscriptionCustomer {
  return customer.frequency !== 'once';
}

function weekParity(date: IsoDate): WeekParity {
  return isoWeekNumber(date) % 2 === 1 ? 'odd' : 'even';
}

/** Whether a subscription customer has a cleaning on the given date. */
function hasCleaningOn(customer: SubscriptionCustomer, date: IsoDate): boolean {
  if (customer.weekday !== isoWeekday(date)) return false;
  if (customer.frequency === 'weekly') return true;
  return customer.parity === weekParity(date);
}

function subscriptionJobs(customers: readonly Customer[], from: IsoDate, to: IsoDate): Job[] {
  const subscribers = customers.filter(isSubscriptionCustomer);
  return workdaysInRange(from, to).flatMap((date) =>
    subscribers
      .filter((customer) => hasCleaningOn(customer, date))
      .map((customer) => ({
        id: jobId(customer.id, date, customer.slot),
        customerId: customer.id,
        date,
        slot: customer.slot,
      })),
  );
}

function oneTimeJobs(orders: readonly Order[], from: IsoDate, to: IsoDate): Job[] {
  return orders
    .filter((order) => order.date >= from && order.date <= to)
    .map((order) => ({
      id: jobId(order.customerId, order.date, order.slot),
      customerId: order.customerId,
      date: order.date,
      slot: order.slot,
    }));
}

/** By date, then slot (AM before PM), then customer. */
export function compareJobs(first: Job, second: Job): number {
  return (
    first.date.localeCompare(second.date) ||
    SLOTS.indexOf(first.slot) - SLOTS.indexOf(second.slot) ||
    first.customerId.localeCompare(second.customerId)
  );
}

/** All jobs from `from` to `to` (both inclusive), sorted by date, slot and customer. */
export function generateJobs(
  customers: readonly Customer[],
  orders: readonly Order[],
  from: IsoDate,
  to: IsoDate,
): Job[] {
  return [...subscriptionJobs(customers, from, to), ...oneTimeJobs(orders, from, to)].sort(
    compareJobs,
  );
}
