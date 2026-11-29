import { describe, expect, it } from 'vitest';
import { placeOrder, validateOrder, type OrderBook } from '../../src/lib/domain/orders';
import type { Order } from '../../src/lib/domain/types';

// Orders are placed on Tue 2026-10-06; a 7-day lead time makes Tue 2026-10-13 the earliest date.
const book: OrderBook = {
  customers: [
    {
      id: 'cust-01',
      name: 'Virtanen',
      address: 'osoite_example1',
      frequency: 'weekly',
      weekday: 2,
      slot: 'AM',
    },
    {
      id: 'cust-02',
      name: 'Mäkinen',
      address: 'osoite_example2',
      frequency: 'once',
    },
  ],
  orders: [],
};

const order: Order = {
  id: 'order-1',
  customerId: 'cust-02',
  date: '2026-10-13',
  slot: 'PM',
  orderedAt: '2026-10-06',
};

describe('One-time orders need at least 7 days of lead time', () => {
  it('accepts an order exactly 7 days ahead', () => {
    expect(validateOrder(book, order)).toBeNull();
  });

  it('rejects an order 6 days ahead', () => {
    expect(validateOrder(book, { ...order, date: '2026-10-12' })).toBe('too_soon');
  });

  it('rejects an order for the same day', () => {
    expect(validateOrder(book, { ...order, date: '2026-10-06' })).toBe('too_soon');
  });
});

describe('One-time orders are for workdays only', () => {
  it('rejects a Saturday', () => {
    expect(validateOrder(book, { ...order, date: '2026-10-17' })).toBe('weekend');
  });
});

describe('One-time orders must be for a known customer', () => {
  it('rejects an unknown customer', () => {
    expect(validateOrder(book, { ...order, customerId: 'cust-99' })).toBe('unknown_customer');
  });
});

describe('A customer can have only one cleaning per slot', () => {
  it('rejects an order in the slot of the customer’s own subscription', () => {
    const clash: Order = { ...order, customerId: 'cust-01', slot: 'AM' };
    expect(validateOrder(book, clash)).toBe('already_booked');
  });

  it('rejects the same order twice', () => {
    expect(validateOrder({ ...book, orders: [order] }, { ...order, id: 'order-2' })).toBe(
      'already_booked',
    );
  });

  it('accepts the other slot on the same day', () => {
    expect(validateOrder(book, { ...order, customerId: 'cust-01', slot: 'PM' })).toBeNull();
  });
});

describe('Placing an order', () => {
  it('returns a new state with the order added and leaves the old state unchanged', () => {
    const result = placeOrder(book, order);

    expect(result).toEqual({ accepted: true, state: { ...book, orders: [order] } });
    expect(book.orders).toEqual([]);
  });

  it('returns the reason when the order is rejected', () => {
    expect(placeOrder(book, { ...order, date: '2026-10-12' })).toEqual({
      accepted: false,
      reason: 'too_soon',
    });
  });
});
