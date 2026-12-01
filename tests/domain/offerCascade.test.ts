import { describe, expect, it } from 'vitest';
import type { CandidateGroup } from '../../src/lib/domain/offerCandidates';
import {
  approveAcceptances,
  openCascade,
  rejectAcceptances,
  respondToOffer,
  type CascadeStep,
  type OfferCascade,
  type OfferResponse,
} from '../../src/lib/domain/offerCascade';
import type { EmployeeId } from '../../src/lib/domain/types';
import { ANNA, JAKE, LEENA, PETRI, VEIKKO } from './scheduleFixtures';

const GROUP_1: CandidateGroup = { priority: 'behind_target', employeeIds: [LEENA, PETRI, ANNA] };
const GROUP_2: CandidateGroup = { priority: 'full_time', employeeIds: [JAKE, VEIKKO] };

/** Answers in order, starting from the given cascade. */
function answer(cascade: OfferCascade, ...answers: [EmployeeId, OfferResponse][]): CascadeStep {
  return answers.reduce<CascadeStep>(
    (step, [employeeId, response]) => {
      const next = respondToOffer(step.cascade, employeeId, response);
      return { cascade: next.cascade, events: [...step.events, ...next.events] };
    },
    { cascade, events: [] },
  );
}

function statusOf(cascade: OfferCascade, employeeId: EmployeeId) {
  return cascade.offers.find((offer) => offer.employeeId === employeeId)?.status;
}

const sickCover = openCascade([GROUP_1, GROUP_2], 1);
const extraWork = openCascade([GROUP_1, GROUP_2], 2);

describe('The whole first group is offered at once', () => {
  it('sends a pending offer to every member of the first group, and nobody else', () => {
    expect(sickCover.events).toEqual([{ kind: 'group_offered', groupIndex: 0, group: GROUP_1 }]);
    expect(sickCover.cascade.offers).toEqual([
      { employeeId: LEENA, groupIndex: 0, status: 'pending' },
      { employeeId: PETRI, groupIndex: 0, status: 'pending' },
      { employeeId: ANNA, groupIndex: 0, status: 'pending' },
    ]);
    expect(sickCover.cascade.status).toBe('offering');
  });

  it('is unfilled straight away when nobody is free', () => {
    expect(openCascade([], 1)).toEqual({
      cascade: { places: 1, groups: [], currentGroupIndex: -1, offers: [], status: 'unfilled' },
      events: [{ kind: 'unfilled', volunteers: [] }],
    });
  });
});

describe('The fastest acceptance wins', () => {
  it('closes the other offers of the group as filled and waits for the office', () => {
    const { cascade, events } = answer(sickCover.cascade, [ANNA, 'accept']);

    expect(events).toEqual([
      { kind: 'offer_accepted', employeeId: ANNA },
      { kind: 'offers_filled', employeeIds: [LEENA, PETRI] },
      { kind: 'awaiting_approval', employeeIds: [ANNA] },
    ]);
    expect(cascade.status).toBe('awaiting_approval');
    expect(statusOf(cascade, LEENA)).toBe('filled');
  });

  it('does not let a slower worker accept a taken shift', () => {
    const { cascade } = answer(sickCover.cascade, [ANNA, 'accept']);

    expect(() => respondToOffer(cascade, LEENA, 'accept')).toThrow();
  });

  it('keeps waiting while group members are still to answer', () => {
    const { cascade, events } = answer(sickCover.cascade, [LEENA, 'decline']);

    expect(events).toEqual([{ kind: 'offer_declined', employeeId: LEENA }]);
    expect(cascade.currentGroupIndex).toBe(0);
  });

  it('accepts answers only to pending offers', () => {
    expect(() => respondToOffer(sickCover.cascade, JAKE, 'accept')).toThrow();
  });
});

describe('When the whole group declines, the next group is offered', () => {
  it('offers the next group after the last decline', () => {
    const { cascade, events } = answer(
      sickCover.cascade,
      [LEENA, 'decline'],
      [PETRI, 'decline'],
      [ANNA, 'decline'],
    );

    expect(events.at(-1)).toEqual({ kind: 'group_offered', groupIndex: 1, group: GROUP_2 });
    expect(cascade.offers.filter((offer) => offer.status === 'pending')).toEqual([
      { employeeId: JAKE, groupIndex: 1, status: 'pending' },
      { employeeId: VEIKKO, groupIndex: 1, status: 'pending' },
    ]);
  });

  it('is unfilled when every group declines, so the office handles it', () => {
    const { cascade, events } = answer(
      sickCover.cascade,
      [LEENA, 'decline'],
      [PETRI, 'decline'],
      [ANNA, 'decline'],
      [JAKE, 'decline'],
      [VEIKKO, 'decline'],
    );

    expect(cascade.status).toBe('unfilled');
    expect(events.at(-1)).toEqual({ kind: 'unfilled', volunteers: [] });
  });
});

describe('Extra work needs two volunteers', () => {
  it('waits for a second acceptance after the first', () => {
    const { cascade } = answer(extraWork.cascade, [PETRI, 'accept']);

    expect(cascade.status).toBe('offering');
    expect(statusOf(cascade, LEENA)).toBe('pending');
  });

  it('is filled by the first two acceptances', () => {
    const { cascade, events } = answer(extraWork.cascade, [PETRI, 'accept'], [ANNA, 'accept']);

    expect(cascade.status).toBe('awaiting_approval');
    expect(events.slice(-2)).toEqual([
      { kind: 'offers_filled', employeeIds: [LEENA] },
      { kind: 'awaiting_approval', employeeIds: [PETRI, ANNA] },
    ]);
  });

  it('keeps one volunteer and offers the second place to the next group', () => {
    const { cascade } = answer(
      extraWork.cascade,
      [LEENA, 'decline'],
      [PETRI, 'accept'],
      [ANNA, 'decline'],
      [VEIKKO, 'accept'],
    );

    expect(cascade.currentGroupIndex).toBe(1);
    expect(statusOf(cascade, PETRI)).toBe('accepted');
    expect(statusOf(cascade, VEIKKO)).toBe('accepted');
    expect(statusOf(cascade, JAKE)).toBe('filled');
    expect(cascade.status).toBe('awaiting_approval');
  });

  it('names the one volunteer when the groups run out before the second place', () => {
    const { cascade, events } = answer(
      extraWork.cascade,
      [LEENA, 'decline'],
      [PETRI, 'accept'],
      [ANNA, 'decline'],
      [JAKE, 'decline'],
      [VEIKKO, 'decline'],
    );

    expect(cascade.status).toBe('unfilled');
    expect(events.at(-1)).toEqual({ kind: 'unfilled', volunteers: [PETRI] });
  });
});

describe('The office approves or rejects the volunteers', () => {
  const awaiting = answer(sickCover.cascade, [PETRI, 'accept']).cascade;

  it('approves the volunteers', () => {
    expect(approveAcceptances(awaiting)).toEqual({
      cascade: { ...awaiting, status: 'approved' },
      events: [{ kind: 'acceptances_approved', employeeIds: [PETRI] }],
    });
  });

  it('can only decide once all places are taken', () => {
    expect(() => approveAcceptances(sickCover.cascade)).toThrow();
    expect(() => rejectAcceptances(sickCover.cascade)).toThrow();
  });

  it('reopens the offers closed as taken when it rejects', () => {
    const { cascade, events } = rejectAcceptances(awaiting);

    expect(events).toEqual([
      { kind: 'acceptances_rejected', employeeIds: [PETRI] },
      { kind: 'offers_reopened', employeeIds: [LEENA, ANNA] },
    ]);
    expect(cascade.status).toBe('offering');
    expect(statusOf(cascade, PETRI)).toBe('rejected');
    expect(statusOf(cascade, LEENA)).toBe('pending');
  });

  it('moves to the next group after a rejection when nobody is left in the group', () => {
    const lastInGroup = answer(
      sickCover.cascade,
      [LEENA, 'decline'],
      [PETRI, 'decline'],
      [ANNA, 'accept'],
    ).cascade;

    expect(rejectAcceptances(lastInGroup).events.at(-1)).toEqual({
      kind: 'group_offered',
      groupIndex: 1,
      group: GROUP_2,
    });
  });

  it('releases both extra-work volunteers when it rejects', () => {
    const pair = answer(extraWork.cascade, [PETRI, 'accept'], [ANNA, 'accept']).cascade;
    const { cascade } = rejectAcceptances(pair);

    expect(statusOf(cascade, PETRI)).toBe('rejected');
    expect(statusOf(cascade, ANNA)).toBe('rejected');
    expect(statusOf(cascade, LEENA)).toBe('pending');
  });
});
