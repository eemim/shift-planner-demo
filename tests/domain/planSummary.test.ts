import { describe, expect, it } from 'vitest';
import {
  summarizePlan,
  type DayOffReason,
  type EmployeePlanSummary,
} from '../../src/lib/domain/planSummary';
import type { Absence } from '../../src/lib/domain/types';
import {
  ANNA,
  EMPLOYEES,
  fullDays,
  JAKE,
  job,
  LEENA,
  PETRI,
  TOMMI,
  VEIKKO,
  type Schedule,
} from './scheduleFixtures';

// A one-week plan: Mon 2026-10-05 to Sun 2026-10-11.
const MON = '2026-10-05';
const TUE = '2026-10-06';
const WED = '2026-10-07';
const THU = '2026-10-08';
const FRI = '2026-10-09';

function summaryOf(employeeId: string, schedule: Schedule, absences: Absence[] = []) {
  const summary = summarizePlan({
    startDate: MON,
    endDate: '2026-10-11',
    employees: EMPLOYEES,
    ...schedule,
    absences,
  }).find((candidate) => candidate.employeeId === employeeId);
  if (!summary) throw new Error(`No summary for ${employeeId}`);
  return summary;
}

function reasonsOf(summary: EmployeePlanSummary): Record<string, DayOffReason> {
  return Object.fromEntries(
    summary.days.flatMap((day) => (day.kind === 'off' ? [[day.date, day.reason]] : [])),
  );
}

describe('Planned hours and workdays per week', () => {
  it('counts 8 h for each full day', () => {
    const summary = summaryOf(PETRI, fullDays([MON, TUE, WED, THU], PETRI, JAKE));

    expect(summary.weeks).toEqual([{ weekStart: MON, hours: 32, workdays: 4 }]);
  });

  it('shows each workday with its jobs in slot order and the partner', () => {
    const monday = fullDays([MON], PETRI, JAKE);
    const pmFirst = { ...monday, assignments: monday.assignments.toReversed() };

    expect(summaryOf(PETRI, pmFirst).days[0]).toEqual({
      date: MON,
      kind: 'work',
      jobs: [job(MON, 'AM'), job(MON, 'PM')],
      partnerId: JAKE,
      partnerSick: false,
    });
  });

  it('lists every calendar day of the plan, weekends included', () => {
    expect(summaryOf(PETRI, fullDays([MON], PETRI, JAKE)).days).toHaveLength(7);
  });
});

describe('Weekends are always off', () => {
  it('gives Saturday and Sunday the reason weekend', () => {
    const reasons = reasonsOf(summaryOf(PETRI, fullDays([MON], PETRI, JAKE)));

    expect([reasons['2026-10-10'], reasons['2026-10-11']]).toEqual(['weekend', 'weekend']);
  });
});

describe('A full-time worker’s days off are leveling days', () => {
  it('marks a full-time worker’s weekday off as leveling', () => {
    const reasons = reasonsOf(summaryOf(PETRI, fullDays([MON, TUE, WED, THU], PETRI, JAKE)));

    expect(reasons[FRI]).toBe('leveling');
  });
});

describe('Part-time contract days off go next to the weekend first', () => {
  it('gives an 80% worker one contract day, on Friday before Monday', () => {
    const schedule = fullDays([TUE, WED, THU], LEENA, VEIKKO);

    expect(reasonsOf(summaryOf(LEENA, schedule))).toMatchObject({
      [MON]: 'leveling',
      [FRI]: 'contract',
    });
  });

  it('gives a 60% worker two contract days, the closest to the weekend', () => {
    const schedule = fullDays([MON, TUE], ANNA, VEIKKO);

    expect(reasonsOf(summaryOf(ANNA, schedule))).toMatchObject({
      [WED]: 'leveling',
      [THU]: 'contract',
      [FRI]: 'contract',
    });
  });
});

describe('Sick days are shown as sick', () => {
  it('marks the sick day and leaves the contract days to the other days off', () => {
    const sickLeena: Absence = { employeeId: LEENA, date: FRI, type: 'sick', creditedHours: 8 };
    const schedule = fullDays([TUE, WED, THU], LEENA, VEIKKO);

    expect(reasonsOf(summaryOf(LEENA, schedule, [sickLeena]))).toMatchObject({
      [MON]: 'contract',
      [FRI]: 'sick',
    });
  });

  it('does not count a sick day as worked', () => {
    const sickTommi: Absence = { employeeId: TOMMI, date: MON, type: 'sick', creditedHours: 8 };

    expect(summaryOf(TOMMI, { jobs: [], assignments: [] }, [sickTommi]).weeks[0]).toEqual({
      weekStart: MON,
      hours: 0,
      workdays: 0,
    });
  });

  it('shows a sick worker as sick while they still have the day’s jobs', () => {
    const sickTommi: Absence = { employeeId: TOMMI, date: MON, type: 'sick', creditedHours: 8 };
    const summary = summaryOf(TOMMI, fullDays([MON], PETRI, TOMMI), [sickTommi]);

    expect(reasonsOf(summary)[MON]).toBe('sick');
    expect(summary.weeks[0]?.hours).toBe(0);
  });

  it('tells the partner that their partner is sick', () => {
    const sickTommi: Absence = { employeeId: TOMMI, date: MON, type: 'sick', creditedHours: 8 };
    const monday = summaryOf(PETRI, fullDays([MON], PETRI, TOMMI), [sickTommi]).days[0];

    expect(monday).toMatchObject({ kind: 'work', partnerId: TOMMI, partnerSick: true });
  });
});
