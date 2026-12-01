// Offer cascade: hands out a shift to volunteers, group by group. Sick cover (1 place) and
// extra work (2 places, worked as a pair) share it.
//
// The whole current group is offered at once and there is no order within it: the fastest
// acceptances win, and everyone else in the group gets "already taken". When nobody in the
// group is left to answer and places are still open, the next group is offered; any
// acceptance so far is kept. When every group is used up the shift is `unfilled` and the
// office handles it. Once all places are taken the office approves or rejects. A rejection
// releases every volunteer and reopens the offers that were closed as taken, because those
// workers never declined; if nobody is left there, the cascade moves on to the next group.
//
// Every function returns the new cascade plus the events it caused, so the caller can turn
// them into log entries without comparing states.
import type { CandidateGroup } from './offerCandidates';
import type { EmployeeId } from './types';

export type OfferStatus =
  | 'pending'
  | 'accepted'
  | 'declined'
  /** Another worker took the last place first. */
  | 'filled'
  /** The office rejected this worker's acceptance. */
  | 'rejected';

export interface Offer {
  employeeId: EmployeeId;
  /** Index into `OfferCascade.groups`. */
  groupIndex: number;
  status: OfferStatus;
}

export type CascadeStatus = 'offering' | 'awaiting_approval' | 'approved' | 'unfilled';

export interface OfferCascade {
  /** How many volunteers the shift needs: 1 for sick cover, 2 for extra work. */
  places: number;
  /** The candidate groups, fixed when the cascade opens. */
  groups: CandidateGroup[];
  /** The group offered last; -1 before the first. */
  currentGroupIndex: number;
  /** Every offer sent so far, in the order sent. */
  offers: Offer[];
  status: CascadeStatus;
}

export type CascadeEvent =
  | { kind: 'group_offered'; groupIndex: number; group: CandidateGroup }
  | { kind: 'offer_accepted'; employeeId: EmployeeId }
  | { kind: 'offer_declined'; employeeId: EmployeeId }
  /** These workers' offers closed because the places were taken. */
  | { kind: 'offers_filled'; employeeIds: EmployeeId[] }
  | { kind: 'awaiting_approval'; employeeIds: EmployeeId[] }
  | { kind: 'acceptances_approved'; employeeIds: EmployeeId[] }
  | { kind: 'acceptances_rejected'; employeeIds: EmployeeId[] }
  /** Offers closed as taken are open again after a rejection. */
  | { kind: 'offers_reopened'; employeeIds: EmployeeId[] }
  /** Every group is used up; `volunteers` accepted, but too few to fill the places. */
  | { kind: 'unfilled'; volunteers: EmployeeId[] };

export interface CascadeStep {
  cascade: OfferCascade;
  events: CascadeEvent[];
}

export type OfferResponse = 'accept' | 'decline';

function employeeIdsWith(cascade: OfferCascade, status: OfferStatus): EmployeeId[] {
  return cascade.offers.filter((offer) => offer.status === status).map((offer) => offer.employeeId);
}

function withStatus(
  cascade: OfferCascade,
  from: OfferStatus,
  to: OfferStatus,
  employeeIds: readonly EmployeeId[] = employeeIdsWith(cascade, from),
): OfferCascade {
  return {
    ...cascade,
    offers: cascade.offers.map((offer) =>
      offer.status === from && employeeIds.includes(offer.employeeId)
        ? { ...offer, status: to }
        : offer,
    ),
  };
}

/** The workers who accepted and are not rejected: the volunteers the office decides on. */
export function volunteersOf(cascade: OfferCascade): EmployeeId[] {
  return employeeIdsWith(cascade, 'accepted');
}

/** Offers the next group, or gives up when there is none. */
function offerNextGroup(cascade: OfferCascade): CascadeStep {
  const groupIndex = cascade.currentGroupIndex + 1;
  const group = cascade.groups[groupIndex];
  if (!group) {
    return {
      cascade: { ...cascade, status: 'unfilled' },
      events: [{ kind: 'unfilled', volunteers: volunteersOf(cascade) }],
    };
  }
  return {
    cascade: {
      ...cascade,
      currentGroupIndex: groupIndex,
      offers: [
        ...cascade.offers,
        ...group.employeeIds.map((employeeId) => ({
          employeeId,
          groupIndex,
          status: 'pending' as const,
        })),
      ],
    },
    events: [{ kind: 'group_offered', groupIndex, group }],
  };
}

/** After an answer: close the cascade when all places are taken, move on when nobody is left. */
function settle(cascade: OfferCascade): CascadeStep {
  const accepted = volunteersOf(cascade);
  if (accepted.length >= cascade.places) {
    const filled = employeeIdsWith(cascade, 'pending');
    return {
      cascade: { ...withStatus(cascade, 'pending', 'filled'), status: 'awaiting_approval' },
      events: [
        ...(filled.length > 0 ? [{ kind: 'offers_filled' as const, employeeIds: filled }] : []),
        { kind: 'awaiting_approval', employeeIds: accepted },
      ],
    };
  }
  if (employeeIdsWith(cascade, 'pending').length > 0) return { cascade, events: [] };
  return offerNextGroup(cascade);
}

function requireStatus(cascade: OfferCascade, status: CascadeStatus): void {
  if (cascade.status !== status) {
    throw new Error(`The cascade is ${cascade.status}, not ${status}.`);
  }
}

/** Starts the cascade by offering the shift to the first group. */
export function openCascade(groups: readonly CandidateGroup[], places: number): CascadeStep {
  return offerNextGroup({
    places,
    groups: [...groups],
    currentGroupIndex: -1,
    offers: [],
    status: 'offering',
  });
}

/** A worker answers their open offer. Only a pending offer can be answered. */
export function respondToOffer(
  cascade: OfferCascade,
  employeeId: EmployeeId,
  response: OfferResponse,
): CascadeStep {
  requireStatus(cascade, 'offering');
  if (!employeeIdsWith(cascade, 'pending').includes(employeeId)) {
    throw new Error(`Employee ${employeeId} has no open offer.`);
  }
  const answered = withStatus(cascade, 'pending', response === 'accept' ? 'accepted' : 'declined', [
    employeeId,
  ]);
  const answerEvent: CascadeEvent =
    response === 'accept'
      ? { kind: 'offer_accepted', employeeId }
      : { kind: 'offer_declined', employeeId };
  const settled = settle(answered);
  return { cascade: settled.cascade, events: [answerEvent, ...settled.events] };
}

/** The office approves the volunteers. */
export function approveAcceptances(cascade: OfferCascade): CascadeStep {
  requireStatus(cascade, 'awaiting_approval');
  return {
    cascade: { ...cascade, status: 'approved' },
    events: [{ kind: 'acceptances_approved', employeeIds: volunteersOf(cascade) }],
  };
}

/** The office rejects the volunteers; the cascade continues where it stopped. */
export function rejectAcceptances(cascade: OfferCascade): CascadeStep {
  requireStatus(cascade, 'awaiting_approval');
  const rejected = volunteersOf(cascade);
  const reopened = employeeIdsWith(cascade, 'filled');
  const reopenedCascade: OfferCascade = {
    ...withStatus(withStatus(cascade, 'accepted', 'rejected'), 'filled', 'pending'),
    status: 'offering',
  };
  const settled = settle(reopenedCascade);
  return {
    cascade: settled.cascade,
    events: [
      { kind: 'acceptances_rejected', employeeIds: rejected },
      ...(reopened.length > 0 ? [{ kind: 'offers_reopened' as const, employeeIds: reopened }] : []),
      ...settled.events,
    ],
  };
}
