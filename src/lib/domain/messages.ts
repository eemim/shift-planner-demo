// Messages: the in-app inbox that stands in for SMS and email. Each worker and the office
// have their own inbox; "view as" in the UI switches between them.
import type { AppState, Message, MessageRecipient, WithoutId } from './types';

/** Delivers the messages; each gets its id here, so ids are numbered in one place. */
export function sendMessages(state: AppState, messages: readonly WithoutId<Message>[]): AppState {
  const numbered = messages.map((message, index): Message => ({
    ...message,
    id: `msg-${String(state.messages.length + index + 1)}`,
  }));
  return { ...state, messages: [...state.messages, ...numbered] };
}

function isFor(message: Message, recipient: MessageRecipient): boolean {
  if (recipient.kind === 'office') return message.recipient.kind === 'office';
  return (
    message.recipient.kind === 'employee' && message.recipient.employeeId === recipient.employeeId
  );
}

/** The recipient's messages, newest first. */
export function inboxOf(state: AppState, recipient: MessageRecipient): Message[] {
  return state.messages.filter((message) => isFor(message, recipient)).toReversed();
}

/** How many of the recipient's messages are unread. */
export function unreadCount(state: AppState, recipient: MessageRecipient): number {
  return state.messages.filter((message) => message.readAt === null && isFor(message, recipient))
    .length;
}

/** Marks the recipient's unread messages as read on the simulated today. */
export function markInboxRead(state: AppState, recipient: MessageRecipient): AppState {
  const isUnread = (message: Message) => message.readAt === null && isFor(message, recipient);
  if (!state.messages.some(isUnread)) return state;
  return {
    ...state,
    messages: state.messages.map((message) =>
      isUnread(message) ? { ...message, readAt: state.today } : message,
    ),
  };
}
