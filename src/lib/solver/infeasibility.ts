// Infeasibility diagnosis: when the solver finds no plan, explain which capacity limit
// is the likely cause, so the office knows what to change. Two limits can make a block
// impossible: a slot needs more workers than are available that day, or a week needs
// more workdays than the contracts allow. Both are checked by simple counting.
import { CONTRACTS, SLOTS } from '../domain/constants';
import { mondayOf, type IsoDate } from '../domain/dates';
import type { PlanInput } from '../domain/planInput';
import type { Slot } from '../domain/types';
import { modelDays, type ModelDay } from './planVariables';

export type InfeasibilityReason =
  | { kind: 'not_enough_workers'; date: IsoDate; slot: Slot; needed: number; available: number }
  | { kind: 'not_enough_workdays'; weekStart: IsoDate; needed: number; available: number }
  /** Neither limit is exceeded; the cause is a combination of rules. */
  | { kind: 'unknown' };

function workersNeeded(day: ModelDay, slot: Slot): number {
  return 2 * day.cleaningsPerSlot[slot];
}

function slotShortages(day: ModelDay): InfeasibilityReason[] {
  const available = day.availableEmployeeIds.size;
  return SLOTS.flatMap((slot): InfeasibilityReason[] => {
    const needed = workersNeeded(day, slot);
    return needed > available
      ? [{ kind: 'not_enough_workers', date: day.date, slot, needed, available }]
      : [];
  });
}

/**
 * A worker covers at most both slots of a day, so a day needs at least as many workers
 * as its busier slot. Each employee gives a week at most their cap in workdays, and no
 * more than the days they are not absent.
 */
function weeklyShortage(
  input: PlanInput,
  weekStart: IsoDate,
  weekDays: readonly ModelDay[],
): InfeasibilityReason[] {
  const needed = weekDays.reduce(
    (sum, day) => sum + Math.max(...SLOTS.map((slot) => workersNeeded(day, slot))),
    0,
  );
  const available = input.employees.reduce((sum, employee) => {
    const presentDays = weekDays.filter((day) => day.availableEmployeeIds.has(employee.id));
    return sum + Math.min(CONTRACTS[employee.contractPct].maxWorkdaysPerWeek, presentDays.length);
  }, 0);
  return needed > available ? [{ kind: 'not_enough_workdays', weekStart, needed, available }] : [];
}

export function diagnoseInfeasibility(input: PlanInput): InfeasibilityReason[] {
  const days = modelDays(input);
  const weeks = [...Map.groupBy(days, (day) => mondayOf(day.date))];
  const reasons = [
    ...days.flatMap(slotShortages),
    ...weeks.flatMap(([weekStart, weekDays]) => weeklyShortage(input, weekStart, weekDays)),
  ];
  return reasons.length > 0 ? reasons : [{ kind: 'unknown' }];
}
