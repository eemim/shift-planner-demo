import { describe, expect, it } from 'vitest';
import { generateJobs } from '../../src/lib/domain/jobs';
import { buildPlanInput, type PlanningState } from '../../src/lib/domain/planInput';
import { createSeedState } from '../../src/lib/domain/seed';
import type { Absence } from '../../src/lib/domain/types';
import {
  ANNA,
  assign,
  BLOCK_1,
  BLOCK_2,
  EMPLOYEES,
  JAKE,
  LEENA,
  PETRI,
  TOMMI,
  weeklyCustomersInEverySlot,
} from './scheduleFixtures';

// Block 1 is weeks 1–3 (Mon 2026-10-05 to Sun 10-25); block 2 starts on Mon 2026-10-26.

const seedPlanningState: PlanningState = {
  ...createSeedState(),
  approvedAssignments: [],
  absences: [],
};

const everySlotCustomers = weeklyCustomersInEverySlot(1);

/** A state where Petri and Jake did every job of block 1 and it is approved. */
const afterBlock1: PlanningState = {
  periodStart: BLOCK_1.startDate,
  employees: EMPLOYEES,
  customers: everySlotCustomers,
  orders: [],
  approvedAssignments: generateJobs(everySlotCustomers, [], BLOCK_1.startDate, BLOCK_1.endDate).map(
    (job) => assign(job, PETRI, JAKE),
  ),
  absences: [],
};

function targetOf(input: ReturnType<typeof buildPlanInput>, employeeId: string): number {
  return input.employees.find((employee) => employee.id === employeeId)?.targetHours ?? NaN;
}

describe('A plan covers one 3-week block', () => {
  it('runs from Monday to the Sunday three weeks later, with 15 workdays', () => {
    const input = buildPlanInput(seedPlanningState, BLOCK_1.startDate);

    expect(input.startDate).toBe(BLOCK_1.startDate);
    expect(input.endDate).toBe('2026-10-25');
    expect(input.workdays).toHaveLength(15);
  });

  it('contains every job of the block: 39 seed cleanings a week', () => {
    expect(buildPlanInput(seedPlanningState, BLOCK_1.startDate).jobs).toHaveLength(3 * 39);
  });
});

describe('One-time orders received so far are planned in their block', () => {
  const week4Order = {
    id: 'order-2',
    customerId: 'cust-48',
    date: '2026-10-27',
    slot: 'AM' as const,
    orderedAt: '2026-10-08',
  };
  const state = { ...seedPlanningState, orders: [week4Order] };

  it('includes an order in the block it falls in', () => {
    expect(buildPlanInput(state, BLOCK_2.startDate).jobs).toContainEqual(
      expect.objectContaining({ customerId: 'cust-48', date: week4Order.date }),
    );
  });

  it('leaves the order out of other blocks', () => {
    expect(
      buildPlanInput(state, BLOCK_1.startDate).jobs.map((job) => job.customerId),
    ).not.toContain('cust-48');
  });
});

describe('Each employee’s target for the block is the prorated target minus the balance so far', () => {
  it('is 3 weekly targets in the first block, when every balance is 0', () => {
    const input = buildPlanInput(seedPlanningState, BLOCK_1.startDate);

    expect([PETRI, LEENA, ANNA].map((employeeId) => targetOf(input, employeeId))).toEqual([
      112.5, 90, 67.5,
    ]);
  });

  // Petri worked 15 full days (120 h) in block 1 against 112.5 h, so he is 7.5 h ahead.
  it('lowers the target of an employee who is ahead and raises it for one who is behind', () => {
    const input = buildPlanInput(afterBlock1, BLOCK_2.startDate);

    expect(targetOf(input, PETRI)).toBe(112.5 - 7.5);
    expect(targetOf(input, TOMMI)).toBe(112.5 + 112.5);
  });
});

describe('Absences are passed on for the block only', () => {
  it('keeps absences inside the block and drops earlier ones', () => {
    const sick = (date: string): Absence => ({
      employeeId: TOMMI,
      date,
      type: 'sick',
      creditedHours: 0,
    });
    const state = { ...seedPlanningState, absences: [sick('2026-10-23'), sick('2026-10-27')] };

    expect(buildPlanInput(state, BLOCK_2.startDate).absences).toEqual([sick('2026-10-27')]);
  });
});
