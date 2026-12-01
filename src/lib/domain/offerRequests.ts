// Offer requests: runs the offer cascade inside the app state. Sick cover and extra work
// both open a request here, and every step of the cascade is written to the event log.
import { OFFER_PLACES } from './constants';
import { appendToEventLog } from './eventLog';
import { priorityGroups } from './offerCandidates';
import { jobsOn } from './plans';
import { openCascade, respondToOffer, type CascadeStep, type OfferResponse } from './offerCascade';
import type {
  AppState,
  EmployeeId,
  EventLogEntry,
  Job,
  OfferRequest,
  OfferRequestId,
  OfferSubject,
  Slot,
  WithoutId,
} from './types';

export function offerRequestById(state: AppState, requestId: OfferRequestId): OfferRequest {
  const request = state.offerRequests.find((candidate) => candidate.id === requestId);
  if (!request) throw new Error(`Offer request ${requestId} does not exist.`);
  return request;
}

/** The jobs the request hands out, in slot order. */
export function jobsOfRequest(state: AppState, request: OfferRequest): Job[] {
  return jobsOn(state, request.subject.date).filter((job) =>
    request.subject.jobIds.includes(job.id),
  );
}

/** Stores the step's cascade in the request and logs its events. */
export function applyCascadeStep(
  state: AppState,
  requestId: OfferRequestId,
  step: CascadeStep,
): AppState {
  const updated: AppState = {
    ...state,
    offerRequests: state.offerRequests.map((request) =>
      request.id === requestId ? { ...request, cascade: step.cascade } : request,
    ),
  };
  return appendToEventLog(
    updated,
    step.events.map((event): WithoutId<EventLogEntry> => ({
      at: state.today,
      kind: 'offer_progress',
      requestId,
      event,
    })),
  );
}

/** Extra work fills one slot; a sick cover takes over the absent worker's whole day. */
function slotToFill(state: AppState, subject: OfferSubject): Slot | undefined {
  if (subject.kind === 'sick_cover') return undefined;
  return jobsOn(state, subject.date).find((job) => subject.jobIds.includes(job.id))?.slot;
}

/**
 * Opens a request for the subject and offers it to the first priority group of the
 * workers free that day. The groups are fixed now, so later balance changes don't
 * reshuffle a running cascade.
 */
export function openOfferRequest(state: AppState, subject: OfferSubject): AppState {
  const requestId = `offer-${String(state.offerRequests.length + 1)}`;
  const step = openCascade(
    priorityGroups(state, subject.date, slotToFill(state, subject)),
    OFFER_PLACES[subject.kind],
  );
  const request: OfferRequest = {
    id: requestId,
    openedAt: state.today,
    subject,
    cascade: step.cascade,
  };
  return applyCascadeStep(
    { ...state, offerRequests: [...state.offerRequests, request] },
    requestId,
    step,
  );
}

/** A worker accepts or declines their open offer. */
export function respondToOfferRequest(
  state: AppState,
  requestId: OfferRequestId,
  employeeId: EmployeeId,
  response: OfferResponse,
): AppState {
  const request = offerRequestById(state, requestId);
  return applyCascadeStep(state, requestId, respondToOffer(request.cascade, employeeId, response));
}
