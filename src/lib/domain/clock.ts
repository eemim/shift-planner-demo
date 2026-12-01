// Simulated clock: moves "today" forward and fires the scripted demo events it passes.
// The clock only ever moves forward (a reset reseeds the whole state), so an event fires
// exactly when the clock moves from before its date to on or after it. No "fired" flag
// is needed. Each event happens on its own date, also when "+1 week" jumps past it, so a
// sick call covers the days from its date on.
//
// The demo models one leveling period, so the clock stops inside it: a step that would
// leave the period does nothing, and the UI disables it.
import { levelingPeriodEnd } from './balance';
import { addDays, nextWorkday, type IsoDate } from './dates';
import { appendToEventLog } from './eventLog';
import { placeOrder } from './orders';
import { reportSick } from './sickReport';
import type { AppState, IncomingOrderEvent, ScheduledEvent } from './types';

/** "+1 day": weekends are skipped, so Friday moves to Monday. */
export function advanceOneDay(state: AppState): AppState {
  return moveClockTo(state, nextWorkday(state.today));
}

/** "+1 week": the same weekday one week later. */
export function advanceOneWeek(state: AppState): AppState {
  return moveClockTo(state, addDays(state.today, 7));
}

export function canAdvanceOneDay(state: AppState): boolean {
  return isInPeriod(state, nextWorkday(state.today));
}

export function canAdvanceOneWeek(state: AppState): boolean {
  return isInPeriod(state, addDays(state.today, 7));
}

function isInPeriod(state: AppState, date: IsoDate): boolean {
  return date <= levelingPeriodEnd(state.periodStart);
}

function moveClockTo(state: AppState, newToday: IsoDate): AppState {
  if (!isInPeriod(state, newToday)) return state;
  const passedEvents = state.scheduledEvents
    .filter((event) => event.at > state.today && event.at <= newToday)
    .sort((first, second) => first.at.localeCompare(second.at));
  const fired = passedEvents.reduce(
    (current, event) => fireEvent({ ...current, today: event.at }, event),
    state,
  );
  return { ...fired, today: newToday };
}

function fireEvent(state: AppState, event: ScheduledEvent): AppState {
  switch (event.kind) {
    case 'incoming_order':
      return fireIncomingOrder(state, event);
    case 'sick_call':
      return reportSick(state, event.employeeId);
  }
}

function fireIncomingOrder(state: AppState, event: IncomingOrderEvent): AppState {
  const result = placeOrder(state, event.order);
  const { at, order } = event;
  return result.accepted
    ? appendToEventLog(result.state, [{ at, kind: 'order_received', order }])
    : appendToEventLog(state, [{ at, kind: 'order_rejected', order, reason: result.reason }]);
}
