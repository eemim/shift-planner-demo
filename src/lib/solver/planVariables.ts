// Planning model variables: the sets (employees, workdays) and the LP variable names
// built from them, shared by the hard constraints and the soft objective.
//
// The model plans per worker, not per pair: x[e,d,s] = 1 when worker e cleans in slot s
// on day d. Cleanings in the same slot are interchangeable for every rule, so pairs and
// customers are matched to the planned workers after solving, in the pairing step. This
// keeps the model small enough to solve in seconds.
import { SLOTS } from '../domain/constants';
import type { IsoDate } from '../domain/dates';
import type { PlanEmployee, PlanInput } from '../domain/planInput';
import type { EmployeeId, Slot } from '../domain/types';
import { absentWorkerDays, workerDayKey } from '../domain/workerShifts';
import { term, type LinearTerm } from './linearModel';

export interface IndexedEmployee {
  employee: PlanEmployee;
  index: number;
}

/** One workday of the block: how many cleanings each slot has, and who can work. */
export interface ModelDay {
  date: IsoDate;
  index: number;
  cleaningsPerSlot: Record<Slot, number>;
  availableEmployeeIds: Set<EmployeeId>;
}

export function indexedEmployees(input: PlanInput): IndexedEmployee[] {
  return input.employees.map((employee, index) => ({ employee, index }));
}

export function modelDays(input: PlanInput): ModelDay[] {
  const absentDays = absentWorkerDays(input.absences);
  return input.workdays.map((date, index) => {
    const jobsThatDay = input.jobs.filter((job) => job.date === date);
    const cleaningsIn = (slot: Slot) => jobsThatDay.filter((job) => job.slot === slot).length;
    return {
      date,
      index,
      cleaningsPerSlot: { AM: cleaningsIn('AM'), PM: cleaningsIn('PM') },
      availableEmployeeIds: new Set(
        input.employees
          .filter((employee) => !absentDays.has(workerDayKey(employee.id, date)))
          .map((employee) => employee.id),
      ),
    };
  });
}

/** 5. An absent worker gets no variables that day, which fixes works[e,d] = 0. */
export function isAvailable({ employee }: IndexedEmployee, day: ModelDay): boolean {
  return day.availableEmployeeIds.has(employee.id);
}

/** The `e_d` suffix of a per-worker, per-day name, e.g. `iso_3_7` for iso[3,7]. */
export function workerDayName(employee: IndexedEmployee, day: ModelDay): string {
  return `${String(employee.index)}_${String(day.index)}`;
}

/** `x[e,d,s]`: worker e cleans in slot s on day d. */
export function slotVariable(employee: IndexedEmployee, day: ModelDay, slot: Slot): string {
  return `x_${slot}_${workerDayName(employee, day)}`;
}

/** `f[e,d]`: worker e cleans in both slots on day d (a full day). */
export function fullDayVariable(employee: IndexedEmployee, day: ModelDay): string {
  return `f_${workerDayName(employee, day)}`;
}

/** cleanings[e,d] = Σ_s x[e,d,s], as terms. Empty when the worker is absent. */
export function cleaningsOn(employee: IndexedEmployee, day: ModelDay): LinearTerm[] {
  if (!isAvailable(employee, day)) return [];
  return SLOTS.map((slot) => term(slotVariable(employee, day, slot)));
}

/** works[e,d] = x[e,d,AM] + x[e,d,PM] − f[e,d], as terms. Empty when the worker is absent. */
export function worksOn(employee: IndexedEmployee, day: ModelDay): LinearTerm[] {
  if (!isAvailable(employee, day)) return [];
  return [...cleaningsOn(employee, day), term(fullDayVariable(employee, day), -1)];
}

/** The same terms with opposite signs, for moving an expression to the other side. */
export function negated(terms: readonly LinearTerm[]): LinearTerm[] {
  return terms.map(({ variable, coefficient }) => term(variable, -coefficient));
}
