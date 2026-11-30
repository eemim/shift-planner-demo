import { describe, expect, it } from 'vitest';
import { inboxOf } from '../../src/lib/domain/messages';
import { openOfferRequest, respondToOfferRequest } from '../../src/lib/domain/offerRequests';
import { createSeedState } from '../../src/lib/domain/seed';
import type { AppState } from '../../src/lib/domain/types';
import { messageText } from '../../src/lib/messageTemplates';

// Seed workers: Petri emp-01, Tommi emp-04, Leena emp-07. Customer cust-01 is cleaned
// on Monday mornings, cust-04 on Monday afternoons.
const MONDAY = '2026-10-05';
const seed = createSeedState();
const state: AppState = openOfferRequest(
  { ...seed, absences: [{ employeeId: 'emp-04', date: MONDAY, type: 'sick', creditedHours: 8 }] },
  {
    kind: 'sick_cover',
    date: MONDAY,
    jobIds: ['cust-01:2026-10-05:AM'],
    absentEmployeeId: 'emp-04',
    partnerId: 'emp-01',
  },
);

describe('Messages fill the date, times, customers and partner into the template', () => {
  it('describes the offered shift to a candidate', () => {
    const [offer] = inboxOf(state, { kind: 'employee', employeeId: 'emp-07' });
    if (!offer) throw new Error('Leena got no offer');

    expect(messageText(state, offer)).toBe(
      'Shift available on Mon 5 Oct 2026: 08:00–12:00 Virtanen, osoite_example01, with Petri. The first to accept gets it.',
    );
  });

  it('names the volunteer and the sick worker to the office', () => {
    const accepted = respondToOfferRequest(state, 'offer-1', 'emp-07', 'accept');
    const [approval] = inboxOf(accepted, { kind: 'office' });
    if (!approval) throw new Error('The office got no message');

    expect(messageText(accepted, approval)).toBe(
      'Leena accepted the cover for Tommi on Mon 5 Oct 2026. Please approve or reject.',
    );
  });
});
