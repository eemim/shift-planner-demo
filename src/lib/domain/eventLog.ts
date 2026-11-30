// Event log: appends entries to the office's log of everything that happened in the demo.
// Entries get their id here, so ids are numbered in one place.
import type { AppState, EventLogEntry, WithoutId } from './types';

export function appendToEventLog(
  state: AppState,
  entries: readonly WithoutId<EventLogEntry>[],
): AppState {
  const numbered = entries.map((entry, index): EventLogEntry => ({
    ...entry,
    id: `log-${String(state.eventLog.length + index + 1)}`,
  }));
  return { ...state, eventLog: [...state.eventLog, ...numbered] };
}
