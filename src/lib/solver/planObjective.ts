// Planning objective: the soft rules as a weighted sum to minimize, plus the helper
// variables and constraints that linearize them. All weights live in OBJECTIVE_WEIGHTS.
// Customer continuity is not here: it is about pairs, which the pairing step forms.
import { CLEANING_HOURS } from '../domain/constants';
import { addDays } from '../domain/dates';
import { term, type LinearConstraint, type LinearTerm } from './linearModel';
import {
  cleaningsOn,
  fullDayVariable,
  negated,
  worksOn,
  type IndexedEmployee,
  type ModelDay,
} from './planVariables';

/** Penalty per unit. The spec ranks balance high and the other two medium. */
export const OBJECTIVE_WEIGHTS = {
  /** Per hour between an employee's planned hours and their target for the block. */
  balanceDeviationPerHour: 10,
  /**
   * Per hour of the largest deviation of any one employee. The total shortfall is fixed
   * by the amount of work, so without this the solver may leave one employee far behind.
   */
  largestDeviationPerHour: 10,
  /** A pair's single-cleaning day costs this for each of its two workers. */
  singleCleaningDayPerWorker: 10,
  isolatedDayOff: 20,
} as const;

export interface ObjectiveParts {
  objective: LinearTerm[];
  constraints: LinearConstraint[];
}

const NO_PARTS: ObjectiveParts = { objective: [], constraints: [] };

const LARGEST_DEVIATION = 'dev_max';

function combine(parts: readonly ObjectiveParts[]): ObjectiveParts {
  return {
    objective: parts.flatMap((part) => part.objective),
    constraints: parts.flatMap((part) => part.constraints),
  };
}

/**
 * Balance deviation: hours − target = over − under with over, under ≥ 0, so
 * over + under = |hours − target|. The largest deviation is at least every over + under.
 */
function balanceDeviation(employee: IndexedEmployee, days: readonly ModelDay[]): ObjectiveParts {
  const over = `dev_over_${String(employee.index)}`;
  const under = `dev_under_${String(employee.index)}`;
  const hours = days
    .flatMap((day) => cleaningsOn(employee, day))
    .map((cleaning) => term(cleaning.variable, CLEANING_HOURS));
  return {
    objective: [
      term(over, OBJECTIVE_WEIGHTS.balanceDeviationPerHour),
      term(under, OBJECTIVE_WEIGHTS.balanceDeviationPerHour),
    ],
    constraints: [
      {
        name: `hours_${String(employee.index)}`,
        terms: [...hours, term(over, -1), term(under)],
        sense: '=',
        rightHandSide: employee.employee.targetHours,
      },
      {
        name: `largest_dev_${String(employee.index)}`,
        terms: [term(LARGEST_DEVIATION), term(over, -1), term(under, -1)],
        sense: '>=',
        rightHandSide: 0,
      },
    ],
  };
}

/**
 * Single-cleaning day: x[e,d,AM] + x[e,d,PM] − 2·f[e,d] is 1 exactly when the worker
 * cleans in one slot only, so it is penalized directly without a helper variable.
 */
function singleCleaningDays(employee: IndexedEmployee, days: readonly ModelDay[]): LinearTerm[] {
  const weight = OBJECTIVE_WEIGHTS.singleCleaningDayPerWorker;
  return days.flatMap((day) => {
    const cleanings = cleaningsOn(employee, day);
    if (cleanings.length === 0) return [];
    return [
      ...cleanings.map((cleaning) => term(cleaning.variable, weight)),
      term(fullDayVariable(employee, day), -2 * weight),
    ];
  });
}

/**
 * Isolated day off: iso[e,d] ≥ works[e,d−1] − works[e,d] + works[e,d+1] − 1. Only days
 * with both neighbours in the same week count: Mon and Fri sit next to a weekend. A sick
 * day is not the worker's day off, so it is never penalized.
 */
function isolatedDaysOff(employee: IndexedEmployee, days: readonly ModelDay[]): ObjectiveParts {
  return combine(
    days.map((day, position): ObjectiveParts => {
      const previous = days[position - 1];
      const next = days[position + 1];
      const works = worksOn(employee, day);
      if (
        previous?.date !== addDays(day.date, -1) ||
        next?.date !== addDays(day.date, 1) ||
        works.length === 0
      ) {
        return NO_PARTS;
      }
      const workerDay = `${String(employee.index)}_${String(day.index)}`;
      const isolated = `iso_${workerDay}`;
      return {
        objective: [term(isolated, OBJECTIVE_WEIGHTS.isolatedDayOff)],
        constraints: [
          {
            name: `isolated_${workerDay}`,
            terms: [
              term(isolated),
              ...negated(worksOn(employee, previous)),
              ...works,
              ...negated(worksOn(employee, next)),
            ],
            sense: '>=',
            rightHandSide: -1,
          },
        ],
      };
    }),
  );
}

export function planObjective(
  employees: readonly IndexedEmployee[],
  days: readonly ModelDay[],
): ObjectiveParts {
  return combine([
    ...employees.map((employee) => balanceDeviation(employee, days)),
    {
      objective: [term(LARGEST_DEVIATION, OBJECTIVE_WEIGHTS.largestDeviationPerHour)],
      constraints: [],
    },
    ...employees.map((employee) => ({
      objective: singleCleaningDays(employee, days),
      constraints: [],
    })),
    ...employees.map((employee) => isolatedDaysOff(employee, days)),
  ]);
}
