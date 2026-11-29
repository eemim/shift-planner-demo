import { describe, expect, it } from 'vitest';
import { generateJobs } from '../../src/lib/domain/jobs';
import type { Customer, Order } from '../../src/lib/domain/types';

// Demo weeks: 2026-10-05 starts ISO week 41 (odd), 2026-10-12 week 42, 2026-10-19 week 43.
const THREE_WEEKS = { from: '2026-10-05', to: '2026-10-25' };

const virtanen: Customer = {
  id: 'virtanen',
  name: 'Virtanen',
  address: 'osoite_example1',
  frequency: 'weekly',
  weekday: 3,
  slot: 'AM',
};

const korhonen: Customer = {
  id: 'korhonen',
  name: 'Korhonen',
  address: 'osoite_example2',
  frequency: 'biweekly',
  weekday: 1,
  slot: 'PM',
  parity: 'odd',
};

const nieminen: Customer = {
  id: 'nieminen',
  name: 'Nieminen',
  address: 'osoite_example3',
  frequency: 'biweekly',
  weekday: 1,
  slot: 'PM',
  parity: 'even',
};

const makinen: Customer = {
  id: 'makinen',
  name: 'Mäkinen',
  address: 'osoite_example4',
  frequency: 'once',
};

function datesOf(customers: Customer[], orders: Order[] = []): string[] {
  return generateJobs(customers, orders, THREE_WEEKS.from, THREE_WEEKS.to).map((job) => job.date);
}

describe('Weekly subscriptions', () => {
  it('create one job every week on the customer’s weekday and slot', () => {
    const jobs = generateJobs([virtanen], [], THREE_WEEKS.from, THREE_WEEKS.to);

    expect(jobs).toEqual([
      {
        id: 'virtanen:2026-10-07:AM',
        customerId: 'virtanen',
        date: '2026-10-07',
        slot: 'AM',
        source: 'subscription',
      },
      expect.objectContaining({ date: '2026-10-14', slot: 'AM' }),
      expect.objectContaining({ date: '2026-10-21', slot: 'AM' }),
    ]);
  });

  it('include jobs on both ends of the range', () => {
    expect(generateJobs([virtanen], [], '2026-10-07', '2026-10-14')).toHaveLength(2);
  });
});

describe('Biweekly subscriptions follow ISO week parity', () => {
  it('clean odd-parity customers in odd ISO weeks only', () => {
    expect(datesOf([korhonen])).toEqual(['2026-10-05', '2026-10-19']);
  });

  it('clean even-parity customers in even ISO weeks only', () => {
    expect(datesOf([nieminen])).toEqual(['2026-10-12']);
  });
});

describe('One-time orders', () => {
  const order: Order = {
    id: 'order-1',
    customerId: 'makinen',
    date: '2026-10-15',
    slot: 'PM',
    orderedAt: '2026-10-06',
  };

  it('create a one-time job on the ordered date and slot', () => {
    const jobs = generateJobs([makinen], [order], THREE_WEEKS.from, THREE_WEEKS.to);

    expect(jobs).toEqual([
      {
        id: 'makinen:2026-10-15:PM',
        customerId: 'makinen',
        date: '2026-10-15',
        slot: 'PM',
        source: 'one_time',
      },
    ]);
  });

  // An order beyond the planned range is not rejected: it stays in `orders` as pending and
  // becomes a job when the block that covers its date is generated.
  it('are left out when they fall outside the range', () => {
    expect(datesOf([makinen], [{ ...order, date: '2026-10-28' }])).toEqual([]);
  });

  it('are the only source of jobs for customers without a subscription', () => {
    expect(datesOf([makinen])).toEqual([]);
  });
});

describe('Generated jobs are stable and ordered', () => {
  it('yield the same jobs and IDs every time', () => {
    const customers = [virtanen, korhonen, nieminen];
    const first = generateJobs(customers, [], THREE_WEEKS.from, THREE_WEEKS.to);
    const second = generateJobs(customers, [], THREE_WEEKS.from, THREE_WEEKS.to);

    expect(second).toEqual(first);
  });

  it('sort jobs by date, then AM before PM', () => {
    const sameDayCustomers: Customer[] = [
      { ...virtanen, id: 'pm-customer', weekday: 1, slot: 'PM' },
      { ...virtanen, id: 'am-customer', weekday: 1, slot: 'AM' },
    ];
    const jobs = generateJobs(sameDayCustomers, [], '2026-10-05', '2026-10-05');

    expect(jobs.map((job) => job.slot)).toEqual(['AM', 'PM']);
  });
});
