// Message templates: the text of every in-app message, with placeholders for the date,
// partner, customers and times. Messages are stored as typed content and turned into text
// only here, so a Finnish version needs only this file and uiText.
import { SLOT_TIMES } from './domain/constants';
import { jobsOfRequest, offerRequestById, partnerFor } from './domain/offerRequests';
import type { AppState, EmployeeId, Message, OfferRequest } from './domain/types';
import { displayNamesOf } from './displayNames';
import { formatDate } from './uiText';

const templates = {
  /** E.g. "08:00–12:00 Virtanen, osoite_example3". */
  cleaning: (start: string, end: string, customer: string, address: string) =>
    `${start}–${end} ${customer}, ${address}`,
  sickCoverOffered: (date: string, cleanings: string, partner: string) =>
    `Shift available on ${date}: ${cleanings}, with ${partner}. The first to accept gets it.`,
  extraWorkOffered: (date: string, cleanings: string) =>
    `Extra work available on ${date}: ${cleanings}. Two volunteers work it as a pair; the first two to accept get it.`,
  shiftTaken: (date: string) => `The shift on ${date} has already been taken. Thanks anyway!`,
  shiftReopened: (date: string) => `The shift on ${date} is open again. Can you take it?`,
  acceptanceApproved: (date: string, cleanings: string, partner: string) =>
    `Confirmed: you work on ${date}: ${cleanings}, with ${partner}.`,
  acceptanceRejected: (date: string) =>
    `The office could not confirm your shift on ${date}. Your schedule stays as it was.`,
  sickCover: (absentWorker: string) => `the cover for ${absentWorker}`,
  extraWork: (customers: string) => `the extra work for ${customers}`,
  awaitingApproval: (volunteers: string, subject: string, date: string) =>
    `${volunteers} accepted ${subject} on ${date}. Please approve or reject.`,
  unfilled: (subject: string, date: string) =>
    `Nobody took ${subject} on ${date}. Please arrange it manually.`,
  unknownPartner: 'another volunteer',
  listSeparator: ' and ',
} as const;

/** The placeholder values of one request, as seen by one recipient. */
interface Placeholders {
  date: string;
  cleanings: string;
  partner: string;
  subject: string;
}

function placeholdersOf(
  state: AppState,
  request: OfferRequest,
  employeeId: EmployeeId | null,
): Placeholders {
  const names = displayNamesOf(state);
  const jobs = jobsOfRequest(state, request);
  const addresses = new Map(state.customers.map((customer) => [customer.id, customer.address]));
  const partnerId = employeeId ? partnerFor(request, employeeId) : null;
  return {
    date: formatDate(request.subject.date),
    cleanings: jobs
      .map((job) =>
        templates.cleaning(
          SLOT_TIMES[job.slot].start,
          SLOT_TIMES[job.slot].end,
          names.customer(job.customerId),
          addresses.get(job.customerId) ?? '',
        ),
      )
      .join(templates.listSeparator),
    partner: partnerId ? names.employee(partnerId) : templates.unknownPartner,
    subject:
      request.subject.kind === 'sick_cover'
        ? templates.sickCover(names.employee(request.subject.absentEmployeeId))
        : templates.extraWork(
            jobs.map((job) => names.customer(job.customerId)).join(templates.listSeparator),
          ),
  };
}

function offerTextOf(request: OfferRequest, { date, cleanings, partner }: Placeholders): string {
  return request.subject.kind === 'sick_cover'
    ? templates.sickCoverOffered(date, cleanings, partner)
    : templates.extraWorkOffered(date, cleanings);
}

/** The offer as the worker sees it: date, times, customers and partner. */
export function offerText(state: AppState, request: OfferRequest, employeeId: EmployeeId): string {
  return offerTextOf(request, placeholdersOf(state, request, employeeId));
}

/** The text of a message, filled in from the app state. */
export function messageText(state: AppState, message: Message): string {
  const request = offerRequestById(state, message.requestId);
  const names = displayNamesOf(state);
  const placeholders = placeholdersOf(
    state,
    request,
    message.recipient.kind === 'employee' ? message.recipient.employeeId : null,
  );
  const { date, cleanings, partner, subject } = placeholders;

  switch (message.kind) {
    case 'shift_offered':
      return offerTextOf(request, placeholders);
    case 'shift_taken':
      return templates.shiftTaken(date);
    case 'shift_reopened':
      return templates.shiftReopened(date);
    case 'acceptance_approved':
      return templates.acceptanceApproved(date, cleanings, partner);
    case 'acceptance_rejected':
      return templates.acceptanceRejected(date);
    case 'awaiting_approval':
      return templates.awaitingApproval(
        message.employeeIds.map(names.employee).join(templates.listSeparator),
        subject,
        date,
      );
    case 'unfilled':
      return templates.unfilled(subject, date);
  }
}
