import { describe, expect, it } from 'vitest';
import { inboxOf, sendMessages } from '../../src/lib/domain/messages';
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
