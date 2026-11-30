import { describe, expect, it } from 'vitest';
import {
  freeWorkersOn,
  groupCandidates,
  priorityGroups,
} from '../../src/lib/domain/offerCandidates';
import { approvePlan, draftPlan, storeDraftPlan } from '../../src/lib/domain/plans';
import { createSeedState } from '../../src/lib/domain/seed';
import type { AppState, Assignment, EmployeeId } from '../../src/lib/domain/types';
import {
  ANNA,
  assign,
  EMPLOYEES,
  JAKE,
  job,
  LEENA,
  PETRI,
  TOMMI,
  VEIKKO,
  weeklyCustomersInEverySlot,
} from './scheduleFixtures';

const BLOCK_1 = { startDate: '2026-10-05', endDate: '2026-10-25' };
const WEDNESDAY = '2026-10-07';

/** Weekly customer `cust-3AM-1` / `cust-3PM-1` is cleaned on Wednesdays. */
function wednesdayFullDay(employeeA: EmployeeId, employeeB: EmployeeId): Assignment[] {
  return [
    assign(job(WEDNESDAY, 'AM', 'cust-3AM-1'), employeeA, employeeB),
    assign(job(WEDNESDAY, 'PM', 'cust-3PM-1'), employeeA, employeeB),
  ];
}

const base: AppState = {
  ...createSeedState(),
  employees: EMPLOYEES,
  customers: weeklyCustomersInEverySlot(1),
};

function withApprovedBlock(state: AppState, assignments: readonly Assignment[]): AppState {
  const drafted = storeDraftPlan(state, BLOCK_1, assignments);
  return approvePlan(drafted, draftPlan(drafted)?.id ?? '');
}

const ids = (employees: readonly { id: EmployeeId }[]) => employees.map((employee) => employee.id);

describe('A candidate has no work and no absence that day', () => {
  it('leaves out workers with approved work that day', () => {
    const state = withApprovedBlock(base, wednesdayFullDay(PETRI, JAKE));

    expect(ids(freeWorkersOn(state, WEDNESDAY))).toEqual([TOMMI, VEIKKO, LEENA, ANNA]);
  });

  it('leaves out workers with draft work that day', () => {
    const state = storeDraftPlan(base, BLOCK_1, wednesdayFullDay(PETRI, JAKE));

    expect(ids(freeWorkersOn(state, WEDNESDAY))).toEqual([TOMMI, VEIKKO, LEENA, ANNA]);
  });

  it('leaves out absent workers', () => {
    const state: AppState = {
      ...base,
      absences: [{ employeeId: TOMMI, date: WEDNESDAY, type: 'sick', creditedHours: 8 }],
    };

    expect(ids(freeWorkersOn(state, WEDNESDAY))).not.toContain(TOMMI);
  });

  it('counts only work and absences on that day', () => {
    const state: AppState = {
      ...withApprovedBlock(base, wednesdayFullDay(PETRI, JAKE)),
      absences: [{ employeeId: TOMMI, date: WEDNESDAY, type: 'sick', creditedHours: 8 }],
    };

    expect(ids(freeWorkersOn(state, '2026-10-08'))).toEqual(ids(EMPLOYEES));
  });
});

describe('Workers behind target form the first group, most negative first', () => {
  it('puts every negative balance in the first group, whatever the contract', () => {
    const balances = new Map([
      [PETRI, -2],
      [LEENA, -10],
      [ANNA, -4],
      [JAKE, 0],
    ]);

    expect(groupCandidates(EMPLOYEES, balances)[0]).toEqual({
      priority: 'behind_target',
      employeeIds: [LEENA, ANNA, PETRI],
    });
  });
});

describe('Part-time workers come before full-time workers', () => {
  it('groups the remaining workers by contract, in employee order', () => {
    const balances = new Map([[LEENA, -1]]);

    expect(groupCandidates(EMPLOYEES, balances)).toEqual([
      { priority: 'behind_target', employeeIds: [LEENA] },
      { priority: 'part_time', employeeIds: [ANNA] },
      { priority: 'full_time', employeeIds: [PETRI, JAKE, TOMMI, VEIKKO] },
    ]);
  });

  it('places each worker only in the highest group they qualify for', () => {
    const balances = new Map([
      [ANNA, -3],
      [PETRI, -3],
    ]);
    const groups = groupCandidates(EMPLOYEES, balances);
    const allIds = groups.flatMap((group) => group.employeeIds);

    expect(allIds).toHaveLength(EMPLOYEES.length);
    expect(new Set(allIds).size).toBe(EMPLOYEES.length);
  });

  it('leaves out empty groups', () => {
    expect(groupCandidates(EMPLOYEES, new Map()).map((group) => group.priority)).toEqual([
      'part_time',
      'full_time',
    ]);
  });
});

describe('Groups use the projected balance seen from the simulated today', () => {
  it('ranks free workers by how far they are behind their period target', () => {
    // Petri and Jake work on Wednesday; nobody else has work in the period, so every
    // projected balance is negative and the largest targets are furthest behind.
    const state = withApprovedBlock(base, wednesdayFullDay(PETRI, JAKE));

    expect(priorityGroups(state, WEDNESDAY)).toEqual([
      { priority: 'behind_target', employeeIds: [TOMMI, VEIKKO, LEENA, ANNA] },
    ]);
  });
});
