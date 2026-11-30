// Pairing step: turns the solver's per-worker plan into assignments. On each day, workers
// who clean the same slots are paired in plan order (full-day workers together, AM-only
// together, PM-only together), and each slot's jobs go to the pairs working that slot, in
// order. Customer continuity is not considered; it is not needed for the demo.
//
// The model guarantees that every group is even and that each slot has one pair per job.
// If that ever failed, the validator would report the jobs left without a pair.
import { SLOTS } from '../domain/constants';
import type { Assignment, Job, Pair, Slot } from '../domain/types';
import type { PlannedWorkday } from './planModel';

interface WorkingPair extends Pair {
  slots: Slot[];
}

function pairsOfDay(dayWorkdays: readonly PlannedWorkday[]): WorkingPair[] {
  const workersPerPattern = Map.groupBy(dayWorkdays, (workday) => workday.slots.join('+'));
  return [...workersPerPattern.values()].flatMap((workers) =>
    workers.flatMap((second, index) => {
      const first = workers[index - 1];
      if (index % 2 === 0 || !first) return [];
      return [{ employeeA: first.employeeId, employeeB: second.employeeId, slots: second.slots }];
    }),
  );
}

function assignmentsOfDay(pairs: readonly WorkingPair[], dayJobs: readonly Job[]): Assignment[] {
  return SLOTS.flatMap((slot) => {
    const slotPairs = pairs.filter((pair) => pair.slots.includes(slot));
    return dayJobs
      .filter((job) => job.slot === slot)
      .flatMap((job, index) => {
        const pair = slotPairs[index];
        return pair
          ? [{ jobId: job.id, employeeA: pair.employeeA, employeeB: pair.employeeB }]
          : [];
      });
  });
}

export function pairPlannedWorkers(
  workdays: readonly PlannedWorkday[],
  jobs: readonly Job[],
): Assignment[] {
  const workdaysPerDate = Map.groupBy(workdays, (workday) => workday.date);
  return [...workdaysPerDate].flatMap(([date, dayWorkdays]) =>
    assignmentsOfDay(
      pairsOfDay(dayWorkdays),
      jobs.filter((job) => job.date === date),
    ),
  );
}
