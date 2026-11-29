// Simulated clock: moves "today" forward and fires the scripted demo events it passes.
// The clock only ever moves forward (a reset reseeds the whole state), so an event fires
// exactly when the clock moves from before its date to on or after it. No "fired" flag
// is needed.
import { addDays, nextWorkday, type IsoDate } from './dates';
import { placeOrder } from './orders';
import type { AppState, EventLogEntry, IncomingOrderEvent } from './types';

/** "+1 day": weekends are skipped, so Friday moves to Monday. */
export function advanceOneDay(state: AppState): AppState {
  return moveClockTo(state, nextWorkday(state.today));
}

/** "+1 week": the same weekday one week later. */
export function advanceOneWeek(state: AppState): AppState {
  return moveClockTo(state, addDays(state.today, 7));
}

function moveClockTo(state: AppState, newToday: IsoDate): AppState {
  const passedEvents = state.scheduledEvents
    .filter((event) => event.at > state.today && event.at <= newToday)
    .sort((first, second) => first.at.localeCompare(second.at));
  return passedEvents.reduce(fireIncomingOrder, { ...state, today: newToday });
}

function fireIncomingOrder(state: AppState, event: IncomingOrderEvent): AppState {
  const result = placeOrder(state, event.order);
  const base = { id: `log-${String(state.eventLog.length + 1)}`, at: event.at, order: event.order };
  const logEntry: EventLogEntry = result.accepted
    ? { ...base, kind: 'order_received' }
    : { ...base, kind: 'order_rejected', reason: result.reason };
  const nextState = result.accepted ? result.state : state;
  return { ...nextState, eventLog: [...nextState.eventLog, logEntry] };
}
