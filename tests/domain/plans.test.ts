import { describe, expect, it } from 'vitest';
import { advanceOneDay } from '../../src/lib/domain/clock';
import { buildPlanInput } from '../../src/lib/domain/planInput';
import {
  approvedPlans,
  approvePlan,
  assignmentsWithStatus,
  canPlanNextBlock,
  currentBalances,
  draftPlan,
  nextBlockStart,
  planningStateOf,
  planOnDisplay,
  scheduleReminder,
  storeDraftPlan,
  storedPlans,
  summarizeStoredPlan,
} from '../../src/lib/domain/plans';
import { createSeedState } from '../../src/lib/domain/seed';
import type { AppState, Assignment } from '../../src/lib/domain/types';
import { assign, JAKE, job, LEENA, PETRI, TOMMI } from './scheduleFixtures';

const BLOCK_1 = { startDate: '2026-10-05', endDate: '2026-10-25' };
const BLOCK_2 = { startDate: '2026-10-26', endDate: '2026-11-15' };
const BLOCK_3 = { startDate: '2026-11-16', endDate: '2026-12-06' };

const block1Assignments: Assignment[] = [assign(job('2026-10-05', 'AM'), PETRI, JAKE)];
const block2Assignments: Assignment[] = [assign(job('2026-10-26', 'AM'), TOMMI, LEENA)];

const seed = createSeedState();

function approvedBlock1(): AppState {
  const drafted = storeDraftPlan(seed, BLOCK_1, block1Assignments);
  return approvePlan(drafted, draftPlan(drafted)?.id ?? '');
}

function approvedBlock2(): AppState {
  const drafted = storeDraftPlan(approvedBlock1(), BLOCK_2, block2Assignments);
  return approvePlan(drafted, draftPlan(drafted)?.id ?? '');
}

describe('The next block follows the last approved plan', () => {
  it('starts at the leveling period start when nothing is approved', () => {
    expect(nextBlockStart(seed)).toBe(BLOCK_1.startDate);
  });

  it('stays on the same block while its plan is only a draft', () => {
    expect(nextBlockStart(storeDraftPlan(seed, BLOCK_1, block1Assignments))).toBe(
      BLOCK_1.startDate,
    );
  });

  it('moves to the Monday after an approved plan', () => {
    expect(nextBlockStart(approvedBlock1())).toBe(BLOCK_2.startDate);
  });
});

describe('A generated block is stored as a draft', () => {
  it('stores the plan as draft version 1, created on the simulated today', () => {
    const today = advanceOneDay(seed).today;
    const state = storeDraftPlan({ ...seed, today }, BLOCK_1, block1Assignments);

    expect(state.plans).toEqual([
      {
        id: 'plan-2026-10-05-v1',
        version: 1,
        ...BLOCK_1,
        status: 'draft',
        createdAt: today,
        manuallyEdited: false,
        approvedAt: null,
      },
    ]);
    expect(assignmentsWithStatus(state, 'draft')).toEqual(block1Assignments);
  });

  it('replaces the earlier draft and its assignments when generated again', () => {
    const regenerated = [assign(job('2026-10-05', 'AM'), TOMMI, LEENA)];
    const state = storeDraftPlan(
      storeDraftPlan(seed, BLOCK_1, block1Assignments),
      BLOCK_1,
      regenerated,
    );

    expect(state.plans.map((plan) => plan.id)).toEqual(['plan-2026-10-05-v2']);
    expect(assignmentsWithStatus(state, 'draft')).toEqual(regenerated);
  });

  it('keeps approved plans untouched when the next block is drafted', () => {
    const state = storeDraftPlan(approvedBlock1(), BLOCK_2, block2Assignments);

    expect(assignmentsWithStatus(state, 'approved')).toEqual(block1Assignments);
    expect(assignmentsWithStatus(state, 'draft')).toEqual(block2Assignments);
  });

  it('refuses a block that is not the next one, so blocks never overlap', () => {
    expect(() => storeDraftPlan(approvedBlock1(), BLOCK_1, block1Assignments)).toThrow();
    expect(() => storeDraftPlan(seed, BLOCK_2, block2Assignments)).toThrow();
  });
});

describe('Approving publishes the draft', () => {
  it('sets the status to approved, dated on the simulated today', () => {
    const state = approvedBlock1();

    expect(state.plans[0]?.status).toBe('approved');
    expect(state.plans[0]?.approvedAt).toBe(seed.today);
    expect(draftPlan(state)).toBeUndefined();
    expect(approvedPlans(state).map((plan) => plan.startDate)).toEqual([BLOCK_1.startDate]);
  });

  it('refuses a plan that is not the current draft', () => {
    const state = approvedBlock1();

    expect(() => approvePlan(state, 'plan-2026-10-05-v1')).toThrow();
    expect(() => approvePlan(seed, 'plan-unknown')).toThrow();
  });
});

describe('Planning counts only approved work as done', () => {
  it('passes approved assignments to planning and leaves drafts out', () => {
    const state = storeDraftPlan(approvedBlock1(), BLOCK_2, block2Assignments);

    expect(planningStateOf(state).approvedAssignments).toEqual(block1Assignments);
  });

  it('builds the next block from the app state', () => {
    const state = approvedBlock1();

    expect(buildPlanInput(planningStateOf(state), nextBlockStart(state)).startDate).toBe(
      BLOCK_2.startDate,
    );
  });
});

describe('The schedule shows the plan the office needs to look at', () => {
  function approvedBlocks1And2(): AppState {
    const drafted = storeDraftPlan(approvedBlock1(), BLOCK_2, block2Assignments);
    return approvePlan(drafted, draftPlan(drafted)?.id ?? '');
  }

  it('shows nothing before the first plan', () => {
    expect(planOnDisplay(seed)).toBeUndefined();
  });

  it('shows the draft waiting for approval first', () => {
    const state = storeDraftPlan(approvedBlock1(), BLOCK_2, block2Assignments);

    expect(planOnDisplay(state)?.status).toBe('draft');
  });

  it('shows the approved plan running today', () => {
    expect(planOnDisplay(approvedBlocks1And2())?.startDate).toBe(BLOCK_1.startDate);
  });

  it('shows the latest approved plan once today is past every plan', () => {
    const state = { ...approvedBlocks1And2(), today: '2026-11-16' };

    expect(planOnDisplay(state)?.startDate).toBe(BLOCK_2.startDate);
  });
});

describe('A stored plan is summarized with its own assignments only', () => {
  it('shows the work of that plan and nothing from other plans', () => {
    const state = storeDraftPlan(approvedBlock1(), BLOCK_2, block2Assignments);
    const block1 = approvedPlans(state)[0];
    if (!block1) throw new Error('Block 1 is not approved');

    const summary = summarizeStoredPlan(state, block1);
    const workdaysOf = (employeeId: string) =>
      summary
        .find((employee) => employee.employeeId === employeeId)
        ?.days.filter((day) => day.kind === 'work').length;

    expect(summary).toHaveLength(seed.employees.length);
    expect(workdaysOf(PETRI)).toBe(1);
    expect(workdaysOf(TOMMI)).toBe(0);
  });
});

describe('Balances count approved work as done and the draft as projected', () => {
  const petriOf = (state: AppState) =>
    currentBalances(state).find((balance) => balance.employeeId === PETRI);

  it('starts every employee at 0 hours with their period target', () => {
    expect(currentBalances(seed).map((balance) => balance.periodTargetHours)).toEqual([
      225, 225, 225, 225, 180, 180, 180, 180, 135, 135,
    ]);
    expect(currentBalances(seed).every((balance) => balance.projectedHours === 0)).toBe(true);
  });

  it('projects the draft but does not count it as done', () => {
    const petri = petriOf(storeDraftPlan(seed, BLOCK_1, block1Assignments));

    expect(petri?.hoursToDate).toBe(0);
    expect(petri?.projectedHours).toBe(4);
  });

  it('counts approved work on past days as done', () => {
    const petri = petriOf({ ...approvedBlock1(), today: '2026-10-06' });

    expect(petri?.hoursToDate).toBe(4);
    expect(petri?.balanceToDate).toBe(4 - 7.5);
  });
});

describe('The office is reminded to plan the next block from Thursday of week 2', () => {
  const block2Reminder = { ...BLOCK_2, draftWaiting: false };

  it('does not remind before the first plan', () => {
    expect(scheduleReminder({ ...seed, today: '2026-10-15' })).toBeNull();
  });

  it('does not remind on Wednesday of the block’s 2nd week', () => {
    expect(scheduleReminder({ ...approvedBlock1(), today: '2026-10-14' })).toBeNull();
  });

  it('reminds to plan the next block on Thursday and Friday of the 2nd week', () => {
    expect(scheduleReminder({ ...approvedBlock1(), today: '2026-10-15' })).toEqual(block2Reminder);
    expect(scheduleReminder({ ...approvedBlock1(), today: '2026-10-16' })).toEqual(block2Reminder);
  });

  it('keeps reminding after Friday while the next block is not approved', () => {
    expect(scheduleReminder({ ...approvedBlock1(), today: '2026-10-19' })).toEqual(block2Reminder);
  });

  it('says when the next block is drafted and only waits for approval', () => {
    const drafted = storeDraftPlan(approvedBlock1(), BLOCK_2, block2Assignments);
    expect(scheduleReminder({ ...drafted, today: '2026-10-15' })).toEqual({
      ...BLOCK_2,
      draftWaiting: true,
    });
  });

  it('stops reminding once the next block is approved', () => {
    expect(scheduleReminder({ ...approvedBlock2(), today: '2026-10-16' })).toBeNull();
  });
});

describe('Only blocks inside the leveling period can be planned', () => {
  it('allows weeks 1–3 and weeks 4–6', () => {
    expect(canPlanNextBlock(seed)).toBe(true);
    expect(canPlanNextBlock(approvedBlock1())).toBe(true);
  });

  it('allows nothing more once weeks 4–6 are approved', () => {
    expect(canPlanNextBlock(approvedBlock2())).toBe(false);
  });

  it('refuses to store a block past the period', () => {
    expect(() => storeDraftPlan(approvedBlock2(), BLOCK_3, [])).toThrow();
  });

  it('gives no reminder in week 5, since nothing more can be planned', () => {
    expect(scheduleReminder({ ...approvedBlock2(), today: '2026-11-05' })).toBeNull();
  });
});

describe('Stored plans are listed oldest block first', () => {
  it('lists the published block before the draft of the next one', () => {
    const drafted = storeDraftPlan(approvedBlock1(), BLOCK_2, block2Assignments);
    const reversed = { ...drafted, plans: drafted.plans.toReversed() };

    expect(storedPlans(reversed).map((plan) => [plan.startDate, plan.status])).toEqual([
      [BLOCK_1.startDate, 'approved'],
      [BLOCK_2.startDate, 'draft'],
    ]);
  });
});
