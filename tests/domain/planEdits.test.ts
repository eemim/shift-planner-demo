import { describe, expect, it } from 'vitest';
import { jobId } from '../../src/lib/domain/jobs';
import {
  draftPairsOn,
  draftViolations,
  editDraft,
  moveJob,
  swapWorkers,
} from '../../src/lib/domain/planEdits';
import {
  approvePlan,
  assignmentsWithStatus,
  draftPlan,
  storeDraftPlan,
} from '../../src/lib/domain/plans';
import { createSeedState } from '../../src/lib/domain/seed';
import type { AppState, Customer, Slot } from '../../src/lib/domain/types';
import { ANNA, assign, JAKE, job, LEENA, PETRI, TOMMI } from './scheduleFixtures';

const MON = '2026-10-05';
const TUE = '2026-10-06';
const BLOCK_1 = { startDate: '2026-10-05', endDate: '2026-10-25' };

function mondayCustomer(id: string, slot: Slot): Customer {
  return {
    id,
    name: 'Virtanen',
    address: 'osoite_example1',
    frequency: 'weekly',
    weekday: 1,
    slot,
  };
}

// Mondays only: two AM cleanings and one PM cleaning, so the block has 9 jobs.
const customers = [
  mondayCustomer('cust-01', 'AM'),
  mondayCustomer('cust-02', 'AM'),
  mondayCustomer('cust-03', 'PM'),
];
const mondayJobs = (date: string) => [
  job(date, 'AM', 'cust-01'),
  job(date, 'AM', 'cust-02'),
  job(date, 'PM', 'cust-03'),
];
const block1Mondays = ['2026-10-05', '2026-10-12', '2026-10-19'];

/** A valid draft: Petri and Jake clean cust-01 and cust-03, Tommi and Leena cust-02. */
function validDraft(): AppState {
  const state = { ...createSeedState(), customers, scheduledEvents: [] };
  const assignments = block1Mondays.flatMap((date) => {
    const [first, second, third] = mondayJobs(date);
    if (!first || !second || !third) throw new Error('Expected three Monday jobs');
    return [assign(first, PETRI, JAKE), assign(second, TOMMI, LEENA), assign(third, PETRI, JAKE)];
  });
  return storeDraftPlan(state, BLOCK_1, assignments);
}

describe('Swapping workers trades their places for the whole day', () => {
  const monday = [
    assign(job(MON, 'AM'), PETRI, JAKE),
    assign(job(MON, 'PM'), PETRI, JAKE),
    assign(job(TUE, 'AM'), PETRI, JAKE),
  ];
  const jobs = [job(MON, 'AM'), job(MON, 'PM'), job(TUE, 'AM')];

  it('gives all of the day’s jobs to a worker who had the day off', () => {
    expect(swapWorkers(monday, jobs, MON, PETRI, ANNA).slice(0, 2)).toEqual([
      assign(job(MON, 'AM'), ANNA, JAKE),
      assign(job(MON, 'PM'), ANNA, JAKE),
    ]);
  });

  it('exchanges two workers who both work that day', () => {
    const twoPairs = [assign(job(MON, 'AM'), PETRI, JAKE), assign(job(MON, 'PM'), TOMMI, LEENA)];

    expect(swapWorkers(twoPairs, jobs, MON, PETRI, LEENA)).toEqual([
      assign(job(MON, 'AM'), LEENA, JAKE),
      assign(job(MON, 'PM'), TOMMI, PETRI),
    ]);
  });

  it('leaves other days untouched', () => {
    expect(swapWorkers(monday, jobs, MON, PETRI, ANNA)[2]).toEqual(
      assign(job(TUE, 'AM'), PETRI, JAKE),
    );
  });
});

describe('Moving a job gives it to another pair', () => {
  it('replaces the pair of that job only', () => {
    const assignments = [assign(job(MON, 'AM'), PETRI, JAKE), assign(job(MON, 'PM'), PETRI, JAKE)];

    expect(
      moveJob(assignments, jobId('cust-01', MON, 'PM'), { employeeA: TOMMI, employeeB: LEENA }),
    ).toEqual([assign(job(MON, 'AM'), PETRI, JAKE), assign(job(MON, 'PM'), TOMMI, LEENA)]);
  });
});

describe('Only the draft is edited, and it is marked as edited by hand', () => {
  it('applies the edit to the draft’s assignments', () => {
    const state = editDraft(validDraft(), {
      kind: 'swap_workers',
      date: MON,
      employeeId: PETRI,
      otherEmployeeId: ANNA,
    });

    expect(assignmentsWithStatus(state, 'draft')).toContainEqual(
      assign(job(MON, 'AM', 'cust-01'), ANNA, JAKE),
    );
    expect(draftPlan(state)?.manuallyEdited).toBe(true);
  });

  it('leaves approved plans untouched', () => {
    const draft = validDraft();
    const approved = approvePlan(draft, draftPlan(draft)?.id ?? '');

    expect(() =>
      editDraft(approved, {
        kind: 'swap_workers',
        date: MON,
        employeeId: PETRI,
        otherEmployeeId: ANNA,
      }),
    ).toThrow();
  });
});

describe('A job can move to any pair working that day', () => {
  it('lists each pair of the day once', () => {
    expect(draftPairsOn(validDraft(), MON)).toEqual([
      { employeeA: PETRI, employeeB: JAKE },
      { employeeA: TOMMI, employeeB: LEENA },
    ]);
  });

  it('lists no pairs on a day without work', () => {
    expect(draftPairsOn(validDraft(), TUE)).toEqual([]);
  });
});

describe('The validator shows what an edit breaks', () => {
  it('finds nothing wrong with a valid draft', () => {
    expect(draftViolations(validDraft())).toEqual([]);
  });

  it('allows an edit that breaks a hard rule, and reports the rule', () => {
    const state = editDraft(validDraft(), {
      kind: 'move_job',
      jobId: jobId('cust-02', MON, 'AM'),
      toPair: { employeeA: PETRI, employeeB: JAKE },
    });

    expect(draftViolations(state)).toEqual([
      { rule: 'worker_double_booked', employeeId: PETRI, date: MON, slot: 'AM' },
      { rule: 'worker_double_booked', employeeId: JAKE, date: MON, slot: 'AM' },
    ]);
  });

  it('reports nothing when there is no draft', () => {
    expect(draftViolations(createSeedState())).toEqual([]);
  });
});
