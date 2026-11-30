// Planning model: turns a PlanInput into a MILP (hard constraints here, soft rules in
// planObjective.ts) and decodes the solution into the slots each worker cleans each day.
// Constraint numbers in the comments follow the "Solver model" section of the spec.
import { CONTRACTS, SLOTS } from '../domain/constants';
import { mondayOf, type IsoDate } from '../domain/dates';
import type { PlanInput } from '../domain/planInput';
import type { EmployeeId, Slot } from '../domain/types';
import { term, type LinearConstraint, type LinearModel } from './linearModel';
import { planObjective } from './planObjective';
import {
  cleaningsOn,
  fullDayVariable,
  indexedEmployees,
  isAvailable,
  modelDays,
  slotVariable,
  worksOn,
  type IndexedEmployee,
  type ModelDay,
} from './planVariables';

/** A day one worker works: the slots they clean. Pairs are formed in the pairing step. */
export interface PlannedWorkday {
  employeeId: EmployeeId;
  date: IsoDate;
  slots: Slot[];
}

export interface PlanModel {
  model: LinearModel;
  employees: IndexedEmployee[];
  days: ModelDay[];
}

/** `k[d]`: the number of pairs working a full day on day d. */
function fullDayPairsVariable(day: ModelDay): string {
  return `k_${String(day.index)}`;
}

/**
 * 1. Every cleaning gets a pair: each slot has exactly two workers per cleaning.
 * 2. Full-day workers can be paired: their number is even. Then the single-slot workers
 *    of each slot are even too, so every planned worker gets a partner for the whole day.
 */
function dayConstraints(day: ModelDay, employees: readonly IndexedEmployee[]): LinearConstraint[] {
  const available = employees.filter((employee) => isAvailable(employee, day));
  const coverage = SLOTS.map((slot): LinearConstraint => ({
    name: `cover_${slot}_${String(day.index)}`,
    terms: available.map((employee) => term(slotVariable(employee, day, slot))),
    sense: '=',
    rightHandSide: 2 * day.cleaningsPerSlot[slot],
  }));
  const evenFullDays: LinearConstraint = {
    name: `even_full_days_${String(day.index)}`,
    terms: [
      ...available.map((employee) => term(fullDayVariable(employee, day))),
      term(fullDayPairsVariable(day), -2),
    ],
    sense: '=',
    rightHandSide: 0,
  };
  return [...coverage, evenFullDays];
}

/** 3. f[e,d] = x[e,d,AM] AND x[e,d,PM]. */
function fullDayDefinition(employee: IndexedEmployee, day: ModelDay): LinearConstraint[] {
  const fullDay = term(fullDayVariable(employee, day));
  const workerDay = `${String(employee.index)}_${String(day.index)}`;
  const morning = term(slotVariable(employee, day, 'AM'), -1);
  const afternoon = term(slotVariable(employee, day, 'PM'), -1);
  return [
    { name: `full_am_${workerDay}`, terms: [fullDay, morning], sense: '<=', rightHandSide: 0 },
    { name: `full_pm_${workerDay}`, terms: [fullDay, afternoon], sense: '<=', rightHandSide: 0 },
    {
      name: `full_both_${workerDay}`,
      terms: [fullDay, morning, afternoon],
      sense: '>=',
      rightHandSide: -1,
    },
  ];
}

/** 4. Weekly workday cap per contract. */
function weeklyCaps(employee: IndexedEmployee, days: readonly ModelDay[]): LinearConstraint[] {
  const weeks = [...Map.groupBy(days, (day) => mondayOf(day.date)).values()];
  return weeks
    .map((weekDays, weekIndex): LinearConstraint => ({
      name: `week_cap_${String(employee.index)}_${String(weekIndex)}`,
      terms: weekDays.flatMap((day) => worksOn(employee, day)),
      sense: '<=',
      rightHandSide: CONTRACTS[employee.employee.contractPct].maxWorkdaysPerWeek,
    }))
    .filter((constraint) => constraint.terms.length > 0);
}

export function buildPlanModel(input: PlanInput): PlanModel {
  const employees = indexedEmployees(input);
  const days = modelDays(input);
  const availableWorkerDays = days.flatMap((day) =>
    employees
      .filter((employee) => isAvailable(employee, day))
      .map((employee) => ({ employee, day })),
  );
  const objective = planObjective(employees, days);

  return {
    model: {
      objective: objective.objective,
      constraints: [
        ...days.flatMap((day) => dayConstraints(day, employees)),
        ...availableWorkerDays.flatMap(({ employee, day }) => fullDayDefinition(employee, day)),
        ...employees.flatMap((employee) => weeklyCaps(employee, days)),
        ...objective.constraints,
      ],
      binaryVariables: availableWorkerDays.flatMap(({ employee, day }) => [
        ...cleaningsOn(employee, day).map((cleaning) => cleaning.variable),
        fullDayVariable(employee, day),
      ]),
      integerVariables: days.map(fullDayPairsVariable),
    },
    employees,
    days,
  };
}

/** The days each worker works, with the slots the solver chose. */
export function decodeWorkdays(
  planModel: PlanModel,
  variableValues: Readonly<Record<string, number>>,
): PlannedWorkday[] {
  const isChosen = (variable: string) => (variableValues[variable] ?? 0) > 0.5;
  return planModel.days.flatMap((day) =>
    planModel.employees.flatMap((employee) => {
      const slots = SLOTS.filter((slot) => isChosen(slotVariable(employee, day, slot)));
      return slots.length > 0 ? [{ employeeId: employee.employee.id, date: day.date, slots }] : [];
    }),
  );
}
