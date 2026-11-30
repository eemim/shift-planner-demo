// Demo seed: the fixed dataset loaded on first visit and on "Reset demo".
// It plays the role of the company's existing database, so it is a plain hand-written
// list rather than generated data.
//
// Weekly load: 30 weekly customers (3 per slot) plus 9 biweekly customers per week give
// 39 cleanings. With the two scripted orders that is about 99% of the team's contract
// hours, so balances end close to 0. Each parity leaves one slot with only 3 cleanings;
// the scripted one-time orders are booked into those slots.
import { dayInWeek, type IsoDate } from './dates';
import type {
  AppState,
  Customer,
  CustomerId,
  Employee,
  IncomingOrderEvent,
  OrderId,
  ScheduledEvent,
  Slot,
  WeekParity,
  Weekday,
} from './types';

export const SCHEMA_VERSION = 5;

/** Monday of ISO week 41. The demo stays inside one year, so week parity never breaks. */
export const DEMO_START_DATE: IsoDate = '2026-10-05';

const MON = 1;
const TUE = 2;
const WED = 3;
const THU = 4;
const FRI = 5;

/** The date of a weekday in demo week 1, 2, 3, … */
function demoDay(week: number, weekday: Weekday): IsoDate {
  return dayInWeek(DEMO_START_DATE, week, weekday);
}

const EMPLOYEES: Employee[] = [
  { id: 'emp-01', name: 'Petri', contractPct: 100 },
  { id: 'emp-02', name: 'Jake', contractPct: 100 },
  { id: 'emp-03', name: 'Ulla', contractPct: 100 },
  { id: 'emp-04', name: 'Tommi', contractPct: 100 },
  { id: 'emp-05', name: 'Marja', contractPct: 80 },
  { id: 'emp-06', name: 'Veikko', contractPct: 80 },
  { id: 'emp-07', name: 'Leena', contractPct: 80 },
  { id: 'emp-08', name: 'Emmi', contractPct: 80 },
  { id: 'emp-09', name: 'Anna', contractPct: 60 },
  { id: 'emp-10', name: 'Laura', contractPct: 60 },
];

/** Fields shared by every customer; addresses are fake and numbered like the IDs. */
function customerBase(id: CustomerId, name: string) {
  return { id, name, address: `osoite_example${id.replace('cust-', '')}` };
}

function weekly(id: CustomerId, name: string, weekday: Weekday, slot: Slot): Customer {
  return { ...customerBase(id, name), frequency: 'weekly', weekday, slot };
}

function biweekly(
  id: CustomerId,
  name: string,
  weekday: Weekday,
  slot: Slot,
  parity: WeekParity,
): Customer {
  return { ...customerBase(id, name), frequency: 'biweekly', weekday, slot, parity };
}

function oneTime(id: CustomerId, name: string): Customer {
  return { ...customerBase(id, name), frequency: 'once' };
}

const CUSTOMERS: Customer[] = [
  // Weekly: three customers in every slot.
  weekly('cust-01', 'Virtanen', MON, 'AM'),
  weekly('cust-02', 'Korhonen', MON, 'AM'),
  weekly('cust-03', 'Mäkinen', MON, 'AM'),
  weekly('cust-04', 'Nieminen', MON, 'PM'),
  weekly('cust-05', 'Mäkelä', MON, 'PM'),
  weekly('cust-06', 'Hämäläinen', MON, 'PM'),
  weekly('cust-07', 'Laine', TUE, 'AM'),
  weekly('cust-08', 'Heikkinen', TUE, 'AM'),
  weekly('cust-09', 'Koskinen', TUE, 'AM'),
  weekly('cust-10', 'Järvinen', TUE, 'PM'),
  weekly('cust-11', 'Lehtonen', TUE, 'PM'),
  weekly('cust-12', 'Lehtinen', TUE, 'PM'),
  weekly('cust-13', 'Saarinen', WED, 'AM'),
  weekly('cust-14', 'Salminen', WED, 'AM'),
  weekly('cust-15', 'Heinonen', WED, 'AM'),
  weekly('cust-16', 'Niemi', WED, 'PM'),
  weekly('cust-17', 'Heikkilä', WED, 'PM'),
  weekly('cust-18', 'Kinnunen', WED, 'PM'),
  weekly('cust-19', 'Salonen', THU, 'AM'),
  weekly('cust-20', 'Turunen', THU, 'AM'),
  weekly('cust-21', 'Salo', THU, 'AM'),
  weekly('cust-22', 'Laitinen', THU, 'PM'),
  weekly('cust-23', 'Tuominen', THU, 'PM'),
  weekly('cust-24', 'Rantanen', THU, 'PM'),
  weekly('cust-25', 'Karjalainen', FRI, 'AM'),
  weekly('cust-26', 'Jokinen', FRI, 'AM'),
  weekly('cust-27', 'Mattila', FRI, 'AM'),
  weekly('cust-28', 'Savolainen', FRI, 'PM'),
  weekly('cust-29', 'Lahtinen', FRI, 'PM'),
  weekly('cust-30', 'Ahonen', FRI, 'PM'),

  // Biweekly, odd ISO weeks: every slot except Wed PM.
  biweekly('cust-31', 'Leinonen', MON, 'AM', 'odd'),
  biweekly('cust-32', 'Hiltunen', MON, 'PM', 'odd'),
  biweekly('cust-33', 'Hirvonen', TUE, 'AM', 'odd'),
  biweekly('cust-34', 'Kallio', TUE, 'PM', 'odd'),
  biweekly('cust-35', 'Miettinen', WED, 'AM', 'odd'),
  biweekly('cust-36', 'Leppänen', THU, 'PM', 'odd'),
  biweekly('cust-49', 'Räsänen', THU, 'AM', 'odd'),
  biweekly('cust-37', 'Aaltonen', FRI, 'AM', 'odd'),
  biweekly('cust-38', 'Manninen', FRI, 'PM', 'odd'),

  // Biweekly, even ISO weeks: every slot except Tue AM.
  biweekly('cust-39', 'Laaksonen', MON, 'AM', 'even'),
  biweekly('cust-50', 'Koivisto', MON, 'PM', 'even'),
  biweekly('cust-40', 'Hakala', TUE, 'PM', 'even'),
  biweekly('cust-41', 'Seppälä', WED, 'AM', 'even'),
  biweekly('cust-42', 'Kettunen', WED, 'PM', 'even'),
  biweekly('cust-43', 'Peltonen', THU, 'AM', 'even'),
  biweekly('cust-44', 'Väisänen', THU, 'PM', 'even'),
  biweekly('cust-45', 'Toivonen', FRI, 'AM', 'even'),
  biweekly('cust-46', 'Honkanen', FRI, 'PM', 'even'),

  // One-time customers: cleaned only through the scripted orders below.
  oneTime('cust-47', 'Kokkonen'),
  oneTime('cust-48', 'Lindroos'),
];

function incomingOrder(
  id: OrderId,
  at: IsoDate,
  customerId: CustomerId,
  date: IsoDate,
  slot: Slot,
): IncomingOrderEvent {
  return { id, kind: 'incoming_order', at, order: { id, customerId, date, slot, orderedAt: at } };
}

const SCHEDULED_EVENTS: ScheduledEvent[] = [
  // Falls in the first published block (weeks 1–3), so it becomes an extra-work offer.
  incomingOrder('order-1', demoDay(1, TUE), 'cust-47', demoDay(3, WED), 'PM'),
  // Falls after the first block, so it stays pending until weeks 4–6 are generated.
  incomingOrder('order-2', demoDay(1, THU), 'cust-48', demoDay(4, TUE), 'AM'),
  // Tommi (emp-04) calls in sick on Friday of week 2, the day after the reminder to plan
  // weeks 4–6, for Fri, Mon and Tue: all in the published first block.
  { id: 'sick-call-1', kind: 'sick_call', at: demoDay(2, FRI), employeeId: 'emp-04' },
];

/** A fresh copy of the demo state, starting on Monday of week 1 with an empty schedule. */
export function createSeedState(): AppState {
  return structuredClone({
    schemaVersion: SCHEMA_VERSION,
    today: DEMO_START_DATE,
    periodStart: DEMO_START_DATE,
    employees: EMPLOYEES,
    customers: CUSTOMERS,
    orders: [],
    scheduledEvents: SCHEDULED_EVENTS,
    eventLog: [],
    plans: [],
    assignments: [],
    absences: [],
    offerRequests: [],
    messages: [],
  });
}
