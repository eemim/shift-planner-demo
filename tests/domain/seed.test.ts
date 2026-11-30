import { describe, expect, it } from 'vitest';
import { addDays, isoWeekday } from '../../src/lib/domain/dates';
import { generateJobs } from '../../src/lib/domain/jobs';
import { validateOrder } from '../../src/lib/domain/orders';
import { createSeedState, DEMO_START_DATE } from '../../src/lib/domain/seed';
import type { Job } from '../../src/lib/domain/types';

const seed = createSeedState();
const DEMO_WEEKS = [1, 2, 3, 4, 5, 6];

function jobsInWeek(week: number, orders = seed.orders): Job[] {
  const monday = addDays(DEMO_START_DATE, (week - 1) * 7);
  return generateJobs(seed.customers, orders, monday, addDays(monday, 6));
}

function mostJobsInOneSlot(jobs: Job[]): number {
  const jobsPerSlot = new Map<string, number>();
  for (const job of jobs) {
    const slotKey = `${job.date} ${job.slot}`;
    jobsPerSlot.set(slotKey, (jobsPerSlot.get(slotKey) ?? 0) + 1);
  }
  return Math.max(...jobsPerSlot.values());
}

describe('The demo starts on Monday of week 1 with an empty schedule', () => {
  it('sets the clock and the leveling period to a Monday, with no orders yet', () => {
    expect(seed.today).toBe(DEMO_START_DATE);
    expect(seed.periodStart).toBe(DEMO_START_DATE);
    expect(isoWeekday(DEMO_START_DATE)).toBe(1);
    expect(seed.orders).toEqual([]);
    expect(seed.eventLog).toEqual([]);
  });

  it('has no plans, assignments or absences', () => {
    expect(seed.plans).toEqual([]);
    expect(seed.assignments).toEqual([]);
    expect(seed.absences).toEqual([]);
  });
});

describe('Seed employees match the contract table', () => {
  it('has six full-time, two 80% and two 60% workers', () => {
    const namesByContract = (contractPct: number) =>
      seed.employees
        .filter((employee) => employee.contractPct === contractPct)
        .map((employee) => employee.name);

    expect(namesByContract(100)).toEqual(['Petri', 'Jake', 'Ulla', 'Marja', 'Tommi', 'Veikko']);
    expect(namesByContract(80)).toEqual(['Leena', 'Emmi']);
    expect(namesByContract(60)).toEqual(['Anna', 'Laura']);
  });
});

describe('Seed customers load about 92% of capacity', () => {
  it('has 30 weekly and 16 biweekly customers, half of them in odd weeks', () => {
    const weekly = seed.customers.filter((customer) => customer.frequency === 'weekly');
    const biweekly = seed.customers.filter((customer) => customer.frequency === 'biweekly');

    expect(weekly).toHaveLength(30);
    expect(biweekly).toHaveLength(16);
    expect(biweekly.filter((customer) => customer.parity === 'odd')).toHaveLength(8);
  });

  it('gives 38 cleanings in every week of the leveling period', () => {
    for (const week of DEMO_WEEKS) expect(jobsInWeek(week)).toHaveLength(38);
  });

  it('never needs more than 4 of the 5 possible pairs in one slot', () => {
    for (const week of DEMO_WEEKS) {
      expect(mostJobsInOneSlot(jobsInWeek(week))).toBeLessThanOrEqual(4);
    }
  });

  it('gives every customer a unique ID and address', () => {
    expect(new Set(seed.customers.map((customer) => customer.id)).size).toBe(48);
    expect(new Set(seed.customers.map((customer) => customer.address)).size).toBe(48);
  });
});

describe('Scripted one-time orders', () => {
  const events = seed.scheduledEvents;

  it('arrive on Tuesday and Thursday of week 1, for weeks 3 and 4', () => {
    expect(events.map((event) => [event.at, event.order.date])).toEqual([
      ['2026-10-06', '2026-10-21'],
      ['2026-10-08', '2026-10-27'],
    ]);
  });

  it('pass every booking rule, including the 7-day lead time', () => {
    for (const event of events) expect(validateOrder(seed, event.order)).toBeNull();
  });

  it('land in a slot that has room, keeping every slot at 4 cleanings or fewer', () => {
    const orders = events.map((event) => event.order);
    expect(mostJobsInOneSlot(jobsInWeek(3, orders))).toBeLessThanOrEqual(4);
    expect(mostJobsInOneSlot(jobsInWeek(4, orders))).toBeLessThanOrEqual(4);
  });
});

describe('The seed is a fixed dataset', () => {
  it('returns an identical but independent copy every time', () => {
    const fresh = createSeedState();

    expect(fresh).toEqual(seed);
    expect(fresh.customers).not.toBe(seed.customers);
  });
});
