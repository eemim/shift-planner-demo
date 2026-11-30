// Domain types shared by all domain modules. Pure data: no behaviour, no framework imports.
import type { IsoDate } from './dates';
import type { CascadeEvent, OfferCascade } from './offerCascade';

/** A cleaning slot: AM is 08:00–12:00, PM is 13:00–17:00. */
export type Slot = 'AM' | 'PM';

/** Employment contract as a percentage of full time. */
export type ContractPct = 100 | 80 | 60;

/** ISO weekday of a workday: 1 = Monday … 5 = Friday. */
export type Weekday = 1 | 2 | 3 | 4 | 5;

/** Biweekly customers are cleaned in either odd or even ISO weeks. */
export type WeekParity = 'odd' | 'even';

export type CustomerId = string;

export type JobId = string;

export type OrderId = string;

interface CustomerBase {
  id: CustomerId;
  name: string;
  address: string;
}

export interface WeeklyCustomer extends CustomerBase {
  frequency: 'weekly';
  weekday: Weekday;
  slot: Slot;
}

export interface BiweeklyCustomer extends CustomerBase {
  frequency: 'biweekly';
  weekday: Weekday;
  slot: Slot;
  parity: WeekParity;
}

/** A customer without a subscription, cleaned only through one-time orders. */
export interface OneTimeCustomer extends CustomerBase {
  frequency: 'once';
}

/** A record before it is given its id; distributes over unions, so each kind keeps its fields. */
export type WithoutId<Entity> = Entity extends unknown ? Omit<Entity, 'id'> : never;

export type SubscriptionCustomer = WeeklyCustomer | BiweeklyCustomer;

export type Customer = SubscriptionCustomer | OneTimeCustomer;

export interface Order {
  id: OrderId;
  customerId: CustomerId;
  date: IsoDate;
  slot: Slot;
  orderedAt: IsoDate;
}

/** Why a one-time order was not accepted. */
export type OrderRejection =
  | 'unknown_customer'
  | 'weekend'
  | 'too_soon'
  /** The customer already has a cleaning in that slot, from a subscription or an order. */
  | 'already_booked';

/** One cleaning on a concrete date and slot. */
export interface Job {
  id: JobId;
  customerId: CustomerId;
  date: IsoDate;
  slot: Slot;
  source: 'subscription' | 'one_time';
}

export type EmployeeId = string;

export interface Employee {
  id: EmployeeId;
  name: string;
  contractPct: ContractPct;
}

/** Two workers who work together. The order of the two carries no meaning. */
export interface Pair {
  employeeA: EmployeeId;
  employeeB: EmployeeId;
}

/** A pair doing one job. */
export interface Assignment extends Pair {
  jobId: JobId;
}

export type PlanId = string;

/** A draft is the office's proposal; an approved plan is published and never changes. */
export type PlanStatus = 'draft' | 'approved';

interface PlanBase {
  id: PlanId;
  /** Counts the drafts generated for this block; regenerating replaces the draft. */
  version: number;
  /** Monday of the block's first week. */
  startDate: IsoDate;
  /** Sunday of the block's last week. */
  endDate: IsoDate;
  createdAt: IsoDate;
  /** The office changed the generated draft by hand. */
  manuallyEdited: boolean;
}

export interface DraftPlan extends PlanBase {
  status: 'draft';
  approvedAt: null;
}

export interface ApprovedPlan extends PlanBase {
  status: 'approved';
  approvedAt: IsoDate;
}

/** One generated 3-week block. Its assignments are stored separately, tagged with its id. */
export type Plan = DraftPlan | ApprovedPlan;

export interface PlannedAssignment extends Assignment {
  planId: PlanId;
}

/**
 * A sick day. Sick days are neutral to the balance, so the worker is credited with the
 * hours they were scheduled for. The credit is fixed when the sickness is reported,
 * because the replacement then takes over the scheduled assignments.
 */
export interface Absence {
  employeeId: EmployeeId;
  date: IsoDate;
  type: 'sick';
  creditedHours: number;
}

/** A scripted demo event: a customer places a one-time order when the clock reaches `at`. */
export interface IncomingOrderEvent {
  id: string;
  kind: 'incoming_order';
  at: IsoDate;
  order: Order;
}

/** A scripted demo event: a worker calls in sick when the clock reaches `at`. */
export interface SickCallEvent {
  id: string;
  kind: 'sick_call';
  at: IsoDate;
  employeeId: EmployeeId;
}

export type ScheduledEvent = IncomingOrderEvent | SickCallEvent;

export type OfferRequestId = string;

/** What an offer request hands out: one day's jobs to cover. */
export type OfferSubject =
  /** The partner keeps the jobs, so one replacement takes the absent worker's place. */
  | {
      kind: 'sick_cover';
      date: IsoDate;
      jobIds: JobId[];
      absentEmployeeId: EmployeeId;
      partnerId: EmployeeId;
    }
  /** A one-time order in a published week, worked by two volunteers as a pair. */
  | { kind: 'extra_work'; date: IsoDate; jobIds: JobId[]; orderId: OrderId };

/** A shift offered to free workers through the offer cascade. */
export interface OfferRequest {
  id: OfferRequestId;
  openedAt: IsoDate;
  subject: OfferSubject;
  cascade: OfferCascade;
}

export type MessageRecipient = { kind: 'office' } | { kind: 'employee'; employeeId: EmployeeId };

/** What a message says; the text comes from the message templates when it is shown. */
export type MessageContent =
  | { kind: 'shift_offered' }
  | { kind: 'shift_taken' }
  | { kind: 'shift_reopened' }
  | { kind: 'acceptance_approved' }
  | { kind: 'acceptance_rejected' }
  | { kind: 'awaiting_approval'; employeeIds: EmployeeId[] }
  | { kind: 'unfilled' };

/** An in-app message about an offer request; there is no real SMS or email. */
export type Message = {
  id: string;
  recipient: MessageRecipient;
  requestId: OfferRequestId;
  createdAt: IsoDate;
  readAt: IsoDate | null;
} & MessageContent;

/** One line in the event log shown to the office. Later pieces add more kinds. */
export type EventLogEntry =
  | { id: string; at: IsoDate; kind: 'order_received'; order: Order }
  | { id: string; at: IsoDate; kind: 'order_rejected'; order: Order; reason: OrderRejection }
  | { id: string; at: IsoDate; kind: 'sick_reported'; employeeId: EmployeeId; dates: IsoDate[] }
  | {
      id: string;
      at: IsoDate;
      kind: 'offer_progress';
      requestId: OfferRequestId;
      event: CascadeEvent;
    };

/** The whole app state, persisted as one JSON object. Each new field bumps the schema version. */
export interface AppState {
  schemaVersion: number;
  /** The simulated clock. Domain logic never reads the real date. */
  today: IsoDate;
  /** First day of the 6-week leveling period; every balance starts at 0 here. */
  periodStart: IsoDate;
  employees: Employee[];
  customers: Customer[];
  orders: Order[];
  scheduledEvents: ScheduledEvent[];
  eventLog: EventLogEntry[];
  plans: Plan[];
  /** The assignments of every plan, draft and approved. */
  assignments: PlannedAssignment[];
  absences: Absence[];
  offerRequests: OfferRequest[];
  messages: Message[];
}
