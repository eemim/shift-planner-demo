import { describe, expect, it } from 'vitest';
import {
  addDays,
  daysBetween,
  isoWeekNumber,
  isWorkday,
  mondayOf,
  nextWorkday,
  weekNumberInPeriod,
  workdaysFrom,
  workdaysInRange,
} from '../../src/lib/domain/dates';

describe('Calendar arithmetic', () => {
  it('adds and counts days across a month end', () => {
    expect(addDays('2026-10-30', 3)).toBe('2026-11-02');
    expect(daysBetween('2026-10-05', '2026-10-12')).toBe(7);
  });
});

describe('Workdays are Monday to Friday', () => {
  it('treats weekends as days off and skips them', () => {
    expect(isWorkday('2026-10-09')).toBe(true);
    expect(isWorkday('2026-10-10')).toBe(false);
    expect(nextWorkday('2026-10-09')).toBe('2026-10-12');
  });

  it('lists the workdays of a range, both ends inclusive', () => {
    expect(workdaysInRange('2026-10-05', '2026-10-11')).toEqual([
      '2026-10-05',
      '2026-10-06',
      '2026-10-07',
      '2026-10-08',
      '2026-10-09',
    ]);
  });

  it('counts workdays from a date on, skipping the weekend', () => {
    expect(workdaysFrom('2026-10-08', 3)).toEqual(['2026-10-08', '2026-10-09', '2026-10-12']);
    expect(workdaysFrom('2026-10-10', 1)).toEqual(['2026-10-12']);
  });
});

describe('Weeks of the leveling period', () => {
  it('finds the Monday that starts a week', () => {
    expect(mondayOf('2026-10-09')).toBe('2026-10-05');
    expect(mondayOf('2026-10-11')).toBe('2026-10-05');
  });

  it('counts demo weeks from the period start', () => {
    expect(weekNumberInPeriod('2026-10-05', '2026-10-05')).toBe(1);
    expect(weekNumberInPeriod('2026-10-05', '2026-10-09')).toBe(1);
    expect(weekNumberInPeriod('2026-10-05', '2026-10-12')).toBe(2);
    expect(weekNumberInPeriod('2026-10-05', '2026-11-13')).toBe(6);
  });
});

describe('ISO week numbers', () => {
  it('numbers the demo weeks from ISO week 41', () => {
    expect(isoWeekNumber('2026-10-05')).toBe(41);
    expect(isoWeekNumber('2026-10-11')).toBe(41);
    expect(isoWeekNumber('2026-10-12')).toBe(42);
  });
});
