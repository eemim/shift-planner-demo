import { describe, expect, it } from 'vitest';
import { inboxOf, markInboxRead, sendMessages, unreadCount } from '../../src/lib/domain/messages';
import { createSeedState } from '../../src/lib/domain/seed';
import type { Message, MessageRecipient, WithoutId } from '../../src/lib/domain/types';
import { LEENA, PETRI } from './scheduleFixtures';

const OFFICE: MessageRecipient = { kind: 'office' };
const leena: MessageRecipient = { kind: 'employee', employeeId: LEENA };
const petri: MessageRecipient = { kind: 'employee', employeeId: PETRI };

function message(recipient: MessageRecipient): WithoutId<Message> {
  return {
    recipient,
    requestId: 'offer-1',
    createdAt: '2026-10-05',
    readAt: null,
    kind: 'shift_offered',
  };
}

const state = sendMessages(createSeedState(), [
  message(leena),
  message(petri),
  message(OFFICE),
  message(leena),
]);

describe('Every worker and the office have their own inbox', () => {
  it('lists only the recipient’s messages, newest first', () => {
    expect(inboxOf(state, leena).map((inboxMessage) => inboxMessage.id)).toEqual([
      'msg-4',
      'msg-1',
    ]);
    expect(inboxOf(state, OFFICE).map((inboxMessage) => inboxMessage.id)).toEqual(['msg-3']);
  });
});

describe('Opening an inbox marks its messages read', () => {
  it('marks the recipient’s messages read today and leaves the others unread', () => {
    const read = markInboxRead({ ...state, today: '2026-10-06' }, leena);

    expect(inboxOf(read, leena).map((inboxMessage) => inboxMessage.readAt)).toEqual([
      '2026-10-06',
      '2026-10-06',
    ]);
    expect(inboxOf(read, petri)[0]?.readAt).toBeNull();
  });

  it('counts the unread messages per inbox', () => {
    const read = markInboxRead(state, leena);

    expect(unreadCount(state, leena)).toBe(2);
    expect(unreadCount(read, leena)).toBe(0);
    expect(unreadCount(read, OFFICE)).toBe(1);
  });

  it('keeps the state as it is when nothing is unread', () => {
    const read = markInboxRead(state, leena);

    expect(markInboxRead(read, leena)).toBe(read);
  });
});
