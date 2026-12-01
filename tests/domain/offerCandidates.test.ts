import { describe, expect, it } from 'vitest';
import {
  freeWorkersOn,
  groupCandidates,
  priorityGroups,
  workersFreeOnlyIn,
} from '../../src/lib/domain/offerCandidates';
import { storeDraftPlan } from '../../src/lib/domain/plans';
import { createSeedState } from '../../src/lib/domain/seed';
import type { AppState, EmployeeId } from '../../src/lib/domain/types';
import {
  ANNA,
  assign,
  BLOCK_1,
  EMPLOYEES,
  JAKE,
  LEENA,
  PETRI,
  TOMMI,
  VEIKKO,
  weeklyCustomersInEverySlot,
  weeklyFullDay,
  weeklyJob,
  withPublishedBlock,
} from './scheduleFixtures';

const WEDNESDAY = '2026-10-07';

const base: AppState = {
  ...createSeedState(),
  employees: EMPLOYEES,
  customers: weeklyCustomersInEverySlot(1),
};

const ids = (employees: readonly { id: EmployeeId }[]) => employees.map((employee) => employee.id);

describe('A candidate has no work and no absence that day', () => {
  it('leaves out workers with approved work that day', () => {
    const state = withPublishedBlock(base, weeklyFullDay(WEDNESDAY, PETRI, JAKE));

    expect(ids(freeWorkersOn(state, WEDNESDAY))).toEqual([TOMMI, VEIKKO, LEENA, ANNA]);
  });

  it('leaves out workers with draft work that day', () => {
    const state = storeDraftPlan(base, BLOCK_1, weeklyFullDay(WEDNESDAY, PETRI, JAKE));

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
      ...withPublishedBlock(base, weeklyFullDay(WEDNESDAY, PETRI, JAKE)),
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
    const state = withPublishedBlock(base, weeklyFullDay(WEDNESDAY, PETRI, JAKE));

    expect(priorityGroups(state, WEDNESDAY)).toEqual([
      { priority: 'behind_target', employeeIds: [TOMMI, VEIKKO, LEENA, ANNA] },
    ]);
  });
});

describe('For extra work, workers free only in its slot come first', () => {
  // Petri and Jake clean only in the morning, Tommi and Veikko only in the afternoon;
  // Leena and Anna have the day off.
  const halfDays = withPublishedBlock(base, [
    assign(weeklyJob(WEDNESDAY, 'AM'), PETRI, JAKE),
    assign(weeklyJob(WEDNESDAY, 'PM'), TOMMI, VEIKKO),
  ]);

  it('finds the workers whose only work that day is in the other slot', () => {
    expect(ids(workersFreeOnlyIn(halfDays, WEDNESDAY, 'PM'))).toEqual([PETRI, JAKE]);
    expect(ids(workersFreeOnlyIn(halfDays, WEDNESDAY, 'AM'))).toEqual([TOMMI, VEIKKO]);
  });

  it('leaves out workers with a full day and absent workers', () => {
    const state: AppState = {
      ...withPublishedBlock({ ...base, customers: weeklyCustomersInEverySlot(2) }, [
        ...weeklyFullDay(WEDNESDAY, PETRI, JAKE),
        assign(weeklyJob(WEDNESDAY, 'AM', 2), TOMMI, VEIKKO),
      ]),
      absences: [{ employeeId: TOMMI, date: WEDNESDAY, type: 'sick', creditedHours: 4 }],
    };

    expect(ids(workersFreeOnlyIn(state, WEDNESDAY, 'PM'))).toEqual([VEIKKO]);
  });

  it('puts them in a group before the workers with the day off', () => {
    expect(priorityGroups(halfDays, WEDNESDAY, 'PM')).toEqual([
      { priority: 'same_day', employeeIds: [PETRI, JAKE] },
      { priority: 'behind_target', employeeIds: [LEENA, ANNA] },
    ]);
  });

  it('has no such group without a slot, as for a sick cover', () => {
    expect(priorityGroups(halfDays, WEDNESDAY).map((group) => group.priority)).toEqual([
      'behind_target',
    ]);
  });
});
