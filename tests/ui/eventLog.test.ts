import { describe, expect, it } from 'vitest';
import { advanceOneDay } from '../../src/lib/domain/clock';
import { openOfferRequest, respondToOfferRequest } from '../../src/lib/domain/offerRequests';
import { createSeedState } from '../../src/lib/domain/seed';
import { displayNamesOf } from '../../src/lib/displayNames';
import type { AppState } from '../../src/lib/domain/types';
import { strings } from '../../src/lib/uiText';

function logLines(state: AppState): string[] {
  const names = displayNamesOf(state);
  return state.eventLog.map((entry) => strings.eventLog.describe(entry, names));
}

describe('The event log tells what happened, one sentence per step', () => {
  it('names the order that arrived', () => {
    expect(logLines(advanceOneDay(createSeedState()))).toEqual([
      'Uusi kertatilaus: Kokkonen ke 21.10. IP.',
    ]);
  });

  it('follows a cover request from the notified group to the office', () => {
    // Seed workers: Petri emp-01, Tommi emp-04, Leena emp-07, Anna emp-09.
    const MONDAY = '2026-10-05';
    const seed = createSeedState();
    const opened = openOfferRequest(
      {
        ...seed,
        employees: seed.employees.filter((employee) =>
          ['emp-01', 'emp-04', 'emp-07', 'emp-09'].includes(employee.id),
        ),
        absences: [{ employeeId: 'emp-04', date: MONDAY, type: 'sick', creditedHours: 8 }],
      },
      {
        kind: 'sick_cover',
        date: MONDAY,
        jobIds: ['cust-01:2026-10-05:AM'],
        absentEmployeeId: 'emp-04',
      },
    );
    const declined = respondToOfferRequest(opened, 'offer-1', 'emp-09', 'decline');

    expect(logLines(respondToOfferRequest(declined, 'offer-1', 'emp-07', 'accept'))).toEqual([
      'Sijaisuus: Tommi, ma 5.10.2026: tarjottu ryhmälle 1 (taseessa tilaa): Petri, Leena ja Anna.',
      'Sijaisuus: Tommi, ma 5.10.2026: Anna kieltäytyi.',
      'Sijaisuus: Tommi, ma 5.10.2026: Leena hyväksyi tarjouksen.',
      'Sijaisuus: Tommi, ma 5.10.2026: tarjous suljettu, vuoro jo täytetty: Petri.',
      'Sijaisuus: Tommi, ma 5.10.2026: odottaa toimiston hyväksyntää: Leena.',
    ]);
  });

  it('names the lone volunteer when extra work goes unfilled', () => {
    // Seed workers: Petri emp-01, Anna emp-09. With no plan both are free.
    const seed = createSeedState();
    const opened = openOfferRequest(
      {
        ...seed,
        employees: seed.employees.filter((employee) => ['emp-01', 'emp-09'].includes(employee.id)),
      },
      {
        kind: 'extra_work',
        date: '2026-10-05',
        jobIds: ['cust-01:2026-10-05:AM'],
        orderId: 'order-1',
      },
    );
    const accepted = respondToOfferRequest(opened, 'offer-1', 'emp-01', 'accept');

    expect(
      logLines(respondToOfferRequest(accepted, 'offer-1', 'emp-09', 'decline')).at(-1),
    ).toMatch(/: vain Petri hyväksyi tarjouksen, tekijöitä jäi puuttumaan; toimisto selvittää\.$/);
  });
});
