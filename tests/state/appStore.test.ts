import { beforeEach, describe, expect, it } from 'vitest';
import { jobId } from '../../src/lib/domain/jobs';
import type { PlanInput } from '../../src/lib/domain/planInput';
import { orderStatuses } from '../../src/lib/domain/orderStatus';
import { draftViolations } from '../../src/lib/domain/planEdits';
import { offerRequestById } from '../../src/lib/domain/offerRequests';
import {
  approvedPlans,
  assignmentsWithStatus,
  currentBalances,
  draftPlan,
} from '../../src/lib/domain/plans';
import { createSeedState } from '../../src/lib/domain/seed';
import type { OfferRequest } from '../../src/lib/domain/types';
import { createMilpSolver } from '../../src/lib/solver/highsSolver';
import { solvePlan, type PlanResult } from '../../src/lib/solver/solvePlan';
import { AppStore, appStore, type PlanSolver } from '../../src/lib/state/appStore.svelte';

// Node has no localStorage, so the store runs on its in-memory fallback here.
// The store is a single shared instance, so every test starts from a reset.
beforeEach(() => {
  appStore.resetDemo();
});

describe('The clock controls move the simulated date', () => {
  it('advances by one workday and by one week', () => {
    appStore.advanceOneDay();
    expect(appStore.state.today).toBe('2026-10-06');

    appStore.advanceOneWeek();
    expect(appStore.state.today).toBe('2026-10-13');
  });
});

describe('Reset demo restores the seed', () => {
  it('discards the clock and the orders that arrived', () => {
    appStore.advanceOneWeek();
    expect(appStore.state.orders).toHaveLength(2);

    appStore.resetDemo();

    expect(appStore.state).toEqual(createSeedState());
  });
});

describe('Without storage the store keeps working in memory', () => {
  it('reports storage as unavailable', () => {
    appStore.advanceOneDay();

    expect(appStore.storageAvailable).toBe(false);
  });
});

/** A solver whose answer the test hands over when it chooses, to look at the store mid-solve. */
function controlledSolver() {
  let answer: (result: PlanResult) => void = () => undefined;
  const calls: PlanInput[] = [];
  const solvePlanInput: PlanSolver = (input) => {
    calls.push(input);
    return new Promise((resolve) => {
      answer = resolve;
    });
  };
  return {
    solvePlanInput,
    calls,
    answer: (result: PlanResult) => {
      answer(result);
    },
  };
}

const INFEASIBLE: PlanResult = { kind: 'infeasible', reasons: [{ kind: 'unknown' }] };

describe('Generate schedule stores the solved block as a draft', () => {
  it('plans weeks 1–3 of the seed and keeps them as a draft', async () => {
    const milpSolver = await createMilpSolver();
    const store = new AppStore((input) => Promise.resolve(solvePlan(milpSolver, input)));

    await store.generateSchedule();

    expect(store.generateOutcome?.kind).toBe('planned');
    expect(draftPlan(store.state)?.startDate).toBe('2026-10-05');
    expect(assignmentsWithStatus(store.state, 'draft')).toHaveLength(3 * 39);
  }, 30_000);

  it('shows that it is solving, and ignores a second press meanwhile', async () => {
    const solver = controlledSolver();
    const store = new AppStore(solver.solvePlanInput);

    const firstPress = store.generateSchedule();
    void store.generateSchedule();
    expect(store.solving).toBe(true);
    expect(solver.calls).toHaveLength(1);

    solver.answer(INFEASIBLE);
    await firstPress;
    expect(store.solving).toBe(false);
  });
});

describe('A schedule that cannot be stored is reported instead', () => {
  it('reports an infeasible block and stores nothing', async () => {
    const store = new AppStore(() => Promise.resolve(INFEASIBLE));

    await store.generateSchedule();

    expect(store.generateOutcome).toEqual(INFEASIBLE);
    expect(store.state.plans).toEqual([]);
  });

  it('reports a crashed solver as failed', async () => {
    const store = new AppStore(() => Promise.reject(new Error('worker crashed')));

    await store.generateSchedule();

    expect(store.generateOutcome).toEqual({ kind: 'failed', reason: 'Error: worker crashed' });
  });

  it('discards a plan solved for a demo that changed meanwhile', async () => {
    const solver = controlledSolver();
    const store = new AppStore(solver.solvePlanInput);

    const press = store.generateSchedule();
    store.advanceOneDay();
    solver.answer({ kind: 'planned', provenOptimal: true, assignments: [], summary: [] });
    await press;

    expect(store.generateOutcome).toEqual({ kind: 'outdated' });
    expect(store.state.plans).toEqual([]);
  });
});

describe('Approve publishes the draft', () => {
  it('turns the draft into an approved plan', async () => {
    const store = new AppStore(() =>
      Promise.resolve({ kind: 'planned', provenOptimal: true, assignments: [], summary: [] }),
    );
    await store.generateSchedule();

    store.approveDraft();

    expect(draftPlan(store.state)).toBeUndefined();
    expect(store.state.plans.map((plan) => plan.status)).toEqual(['approved']);
  });
});

describe('The office can undo offer steps to try another reply', () => {
  /** Block 1 approved with no work in it, on Tuesday of week 1 when order-1 has arrived. */
  async function storeWithExtraWorkOrder(): Promise<AppStore> {
    const store = new AppStore(() =>
      Promise.resolve({ kind: 'planned', provenOptimal: true, assignments: [], summary: [] }),
    );
    await store.generateSchedule();
    store.approveDraft();
    store.advanceOneDay();
    return store;
  }

  function firstPendingOffer(store: AppStore): string {
    const offer = offerRequestById(store.state, 'offer-1').cascade.offers.find(
      (candidate) => candidate.status === 'pending',
    );
    if (!offer) throw new Error('No pending offer');
    return offer.employeeId;
  }

  it('takes back offer steps one at a time, newest first', async () => {
    const store = await storeWithExtraWorkOrder();
    const beforeOffer = store.state;
    store.offerExtraWork('order-1');
    const offered = store.state;
    store.respondToOffer('offer-1', firstPendingOffer(store), 'accept');

    store.undoOfferStep();
    expect(store.state).toBe(offered);

    store.undoOfferStep();
    expect(store.state).toBe(beforeOffer);
    expect(store.canUndoOfferStep).toBe(false);
  });

  it('forgets the offer steps once the clock moves', async () => {
    const store = await storeWithExtraWorkOrder();
    store.offerExtraWork('order-1');
    expect(store.canUndoOfferStep).toBe(true);

    store.advanceOneDay();

    expect(store.canUndoOfferStep).toBe(false);
  });

  it('forgets the offer steps on Reset demo', async () => {
    const store = await storeWithExtraWorkOrder();
    store.offerExtraWork('order-1');

    store.resetDemo();

    expect(store.canUndoOfferStep).toBe(false);
  });
});

describe('The next block is planned on top of the published one', () => {
  /**
   * Demo script steps 2–4 with the real solver: block 1 is generated and approved on
   * Monday of week 1, both scripted orders arrive in week 1, and block 2 is generated on
   * Thursday of week 2.
   */
  async function generateBlock2OnTopOfBlock1() {
    const milpSolver = await createMilpSolver();
    const planInputs: PlanInput[] = [];
    const store = new AppStore((input) => {
      planInputs.push(input);
      return Promise.resolve(solvePlan(milpSolver, input));
    });
    await store.generateSchedule();
    store.approveDraft();
    const publishedBlock1 = store.state.assignments;
    // Monday of week 1 + 8 workdays = Thursday of week 2.
    for (let day = 0; day < 8; day++) store.advanceOneDay();
    await store.generateSchedule();
    return { store, block2Input: planInputs[1], publishedBlock1 };
  }

  it('plans weeks 4–6 with the week-4 order, keeping weeks 1–3 as published', async () => {
    const { store, block2Input, publishedBlock1 } = await generateBlock2OnTopOfBlock1();

    expect(store.generateOutcome?.kind).toBe('planned');
    expect(draftViolations(store.state)).toEqual([]);
    // The week-4 order goes to the solver; the week-3 order stays out, as extra work.
    expect(block2Input?.jobs.map((job) => job.customerId)).toContain('cust-48');
    expect(block2Input?.jobs.map((job) => job.customerId)).not.toContain('cust-47');
    expect(orderStatuses(store.state).map((entry) => entry.status.kind)).toEqual([
      'extra_work',
      'planned',
    ]);

    store.approveDraft();

    expect(approvedPlans(store.state).map((plan) => plan.startDate)).toEqual([
      '2026-10-05',
      '2026-10-26',
    ]);
    const block1PlanId = approvedPlans(store.state)[0]?.id;
    expect(
      store.state.assignments.filter((assignment) => assignment.planId === block1PlanId),
    ).toEqual(publishedBlock1);
  }, 60_000);

  it('levels the hours of both blocks over the period', async () => {
    const { store } = await generateBlock2OnTopOfBlock1();
    store.approveDraft();

    const balances = currentBalances(store.state);
    const projected = balances.map((balance) => balance.projectedBalance);

    // 6 weeks of 39 cleanings plus the week-4 order, each 4 h for two workers.
    expect(balances.reduce((total, balance) => total + balance.projectedHours, 0)).toBe(
      (6 * 39 + 1) * 2 * 4,
    );
    // Work and contract hours almost match (1880 h vs 1890 h before the extra work), so
    // every balance ends within a workday of 0 (seed result: −3 to 0 h; the extra work and
    // sick cover of milestone 7 add hours on top).
    for (const balance of projected) expect(Math.abs(balance)).toBeLessThanOrEqual(8);
  }, 60_000);
});

describe('Generate does nothing once the leveling period is planned', () => {
  it('does not call the solver after weeks 4–6 are approved', async () => {
    const calls: PlanInput[] = [];
    const store = new AppStore((input) => {
      calls.push(input);
      return Promise.resolve({
        kind: 'planned',
        provenOptimal: true,
        assignments: [],
        summary: [],
      });
    });
    // Weeks 1–3, then weeks 4–6.
    await store.generateSchedule();
    store.approveDraft();
    await store.generateSchedule();
    store.approveDraft();

    await store.generateSchedule();

    expect(calls.map((input) => input.startDate)).toEqual(['2026-10-05', '2026-10-26']);
    expect(store.state.plans).toHaveLength(2);
  });
});

describe('The office edits the draft by hand', () => {
  it('applies the edit and keeps it in the state', async () => {
    const mondayAm = jobId('cust-01', '2026-10-05', 'AM');
    const store = new AppStore(() =>
      Promise.resolve({
        kind: 'planned',
        provenOptimal: true,
        assignments: [{ jobId: mondayAm, employeeA: 'emp-01', employeeB: 'emp-02' }],
        summary: [],
      }),
    );
    await store.generateSchedule();

    store.editDraft({
      kind: 'swap_workers',
      date: '2026-10-05',
      employeeId: 'emp-01',
      otherEmployeeId: 'emp-09',
    });

    expect(assignmentsWithStatus(store.state, 'draft')).toEqual([
      { jobId: mondayAm, employeeA: 'emp-09', employeeB: 'emp-02' },
    ]);
    expect(draftPlan(store.state)?.manuallyEdited).toBe(true);
  });
});

describe('The demo script runs end to end with the real solver', () => {
  /** The request as the store holds it now. */
  function requestIn(store: AppStore, requestId: string): OfferRequest {
    const request = store.state.offerRequests.find((candidate) => candidate.id === requestId);
    if (!request) throw new Error(`No request ${requestId}`);
    return request;
  }

  function pendingOffers(store: AppStore, requestId: string): string[] {
    return requestIn(store, requestId)
      .cascade.offers.filter((offer) => offer.status === 'pending')
      .map((offer) => offer.employeeId);
  }

  /** Workers accept in offer order until every place is taken. */
  function acceptUntilFilled(store: AppStore, requestId: string): void {
    for (const employeeId of pendingOffers(store, requestId)) {
      if (requestIn(store, requestId).cascade.status !== 'offering') return;
      store.respondToOffer(requestId, employeeId, 'accept');
    }
  }

  it('fills the extra-work order and the sick cover, and the office approves both', async () => {
    const milpSolver = await createMilpSolver();
    const store = new AppStore((input) => Promise.resolve(solvePlan(milpSolver, input)));

    // Steps 1–2: generate and approve weeks 1–3 on Monday of week 1.
    await store.generateSchedule();
    store.approveDraft();

    // Step 3: on Tuesday the week-3 order arrives and is offered as extra work.
    store.advanceOneDay();
    store.offerExtraWork('order-1');
    acceptUntilFilled(store, 'offer-1');
    expect(requestIn(store, 'offer-1').cascade.status).toBe('awaiting_approval');
    store.approveOffer('offer-1');
    expect(orderStatuses(store.state)[0]?.status).toEqual({
      kind: 'planned',
      planStatus: 'approved',
    });

    // Step 4: on Thursday of week 2 weeks 4–6 are generated and approved.
    for (let day = 0; day < 7; day++) store.advanceOneDay();
    await store.generateSchedule();
    store.approveDraft();

    // Step 5: on Friday Tommi calls in sick for Fri, Mon and Tue.
    store.advanceOneDay();
    const TOMMI = 'emp-04';
    expect(
      store.state.absences
        .filter((absence) => absence.employeeId === TOMMI)
        .map((absence) => absence.date),
    ).toEqual(['2026-10-16', '2026-10-19', '2026-10-20']);
    const coverRequests = store.state.offerRequests.filter(
      (request) => request.subject.kind === 'sick_cover',
    );
    expect(coverRequests.length).toBeGreaterThan(0);

    // The first group gets the offer; one declines if there are others, the next accepts.
    const cover = coverRequests[0];
    if (!cover) throw new Error('Tommi had no published work on his sick days');
    const [first, second] = pendingOffers(store, cover.id);
    if (first && second) store.respondToOffer(cover.id, first, 'decline');
    acceptUntilFilled(store, cover.id);
    const [replacement] = requestIn(store, cover.id)
      .cascade.offers.filter((offer) => offer.status === 'accepted')
      .map((offer) => offer.employeeId);
    if (!replacement) throw new Error('Nobody accepted the cover');
    store.approveOffer(cover.id);

    // Tommi's jobs that day now belong to the replacement; the partner keeps theirs.
    const coveredJobs = assignmentsWithStatus(store.state, 'approved').filter((assignment) =>
      cover.subject.jobIds.includes(assignment.jobId),
    );
    expect(coveredJobs).toHaveLength(cover.subject.jobIds.length);
    for (const assignment of coveredJobs) {
      expect([assignment.employeeA, assignment.employeeB]).toContain(replacement);
      expect([assignment.employeeA, assignment.employeeB]).not.toContain(TOMMI);
    }
    expect(offerRequestById(store.state, cover.id).cascade.status).toBe('approved');
  }, 90_000);
});
