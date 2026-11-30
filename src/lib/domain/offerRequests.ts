// Offer requests: runs the offer cascade inside the app state. Sick cover and extra work
// both open a request here; every step of the cascade is written to the event log and
// turned into in-app messages for the workers and the office.
import { OFFER_PLACES } from './constants';
import type { IsoDate } from './dates';
import { appendToEventLog } from './eventLog';
import { generateJobs } from './jobs';
import { sendMessages } from './messages';
import { priorityGroups } from './offerCandidates';
import {
  openCascade,
  respondToOffer,
  type CascadeEvent,
  type CascadeStep,
  volunteersOf,
  type OfferResponse,
} from './offerCascade';
import type {
  AppState,
  EmployeeId,
  EventLogEntry,
  Job,
  Message,
  MessageContent,
  OfferRequest,
  OfferRequestId,
  OfferSubject,
  WithoutId,
} from './types';

export function offerRequestById(state: AppState, requestId: OfferRequestId): OfferRequest {
  const request = state.offerRequests.find((candidate) => candidate.id === requestId);
  if (!request) throw new Error(`Offer request ${requestId} does not exist.`);
  return request;
}

/** The jobs the request hands out, in slot order. */
export function jobsOfRequest(state: AppState, request: OfferRequest): Job[] {
  const { date, jobIds } = request.subject;
  return generateJobs(state.customers, state.orders, date, date).filter((job) =>
    jobIds.includes(job.id),
  );
}

/** Who hears about a cascade event, and what they are told. */
function messagesFor(
  requestId: OfferRequestId,
  createdAt: IsoDate,
  event: CascadeEvent,
): WithoutId<Message>[] {
  const base = { requestId, createdAt, readAt: null };
  const toEmployees = (employeeIds: readonly EmployeeId[], content: MessageContent) =>
    employeeIds.map((employeeId): WithoutId<Message> => ({
      ...base,
      recipient: { kind: 'employee', employeeId },
      ...content,
    }));
  const toOffice = (content: MessageContent): WithoutId<Message>[] => [
    { ...base, recipient: { kind: 'office' }, ...content },
  ];
  switch (event.kind) {
    case 'group_offered':
      return toEmployees(event.group.employeeIds, { kind: 'shift_offered' });
    case 'offers_filled':
      return toEmployees(event.employeeIds, { kind: 'shift_taken' });
    case 'offers_reopened':
      return toEmployees(event.employeeIds, { kind: 'shift_reopened' });
    case 'acceptances_approved':
      return toEmployees(event.employeeIds, { kind: 'acceptance_approved' });
    case 'acceptances_rejected':
      return toEmployees(event.employeeIds, { kind: 'acceptance_rejected' });
    case 'awaiting_approval':
      return toOffice({ kind: 'awaiting_approval', employeeIds: event.employeeIds });
    case 'unfilled':
      return toOffice({ kind: 'unfilled' });
    case 'offer_accepted':
    case 'offer_declined':
      return [];
  }
}

/** Stores the step's cascade in the request, and logs and announces its events. */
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
  const logged = appendToEventLog(
    updated,
    step.events.map((event): WithoutId<EventLogEntry> => ({
      at: state.today,
      kind: 'offer_progress',
      requestId,
      event,
    })),
  );
  return sendMessages(
    logged,
    step.events.flatMap((event) => messagesFor(requestId, state.today, event)),
  );
}

/**
 * Opens a request for the subject and offers it to the first priority group of the
 * workers free that day. The groups are fixed now, so later balance changes don't
 * reshuffle a running cascade.
 */
export function openOfferRequest(state: AppState, subject: OfferSubject): AppState {
  const requestId = `offer-${String(state.offerRequests.length + 1)}`;
  const step = openCascade(priorityGroups(state, subject.date), OFFER_PLACES[subject.kind]);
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

/**
 * Who the worker works with if they take the request: the sick worker's partner, or for
 * extra work the other accepted volunteer (null while there is none).
 */
export function partnerFor(request: OfferRequest, employeeId: EmployeeId): EmployeeId | null {
  if (request.subject.kind === 'sick_cover') return request.subject.partnerId;
  return volunteersOf(request.cascade).find((volunteer) => volunteer !== employeeId) ?? null;
}

/** The requests the worker can still answer, oldest first. */
export function openOffersFor(state: AppState, employeeId: EmployeeId): OfferRequest[] {
  return state.offerRequests.filter(
    (request) =>
      request.cascade.status === 'offering' &&
      request.cascade.offers.some(
        (offer) => offer.employeeId === employeeId && offer.status === 'pending',
      ),
  );
}
