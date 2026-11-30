// Planning model: turns a PlanInput into a MILP and decodes the solver's values back
// into assignments. Constraint numbers in the comments follow the "Solver model" section
// of the spec. Variables are named by index (pair p, day d, job j) because LP names must
// be short and plain; the model keeps the lookups that translate them back to domain IDs.
import { CONTRACTS, SLOTS } from '../domain/constants';
import { mondayOf, type IsoDate } from '../domain/dates';
import type { PlanInput } from '../domain/planInput';
import type { Assignment, Employee, EmployeeId, Job, Pair } from '../domain/types';
import { workerDayKey } from '../domain/workerShifts';
import { term, type LinearConstraint, type LinearModel, type LinearTerm } from './linearModel';

interface IndexedPair extends Pair {
  index: number;
}

interface IndexedJob {
  job: Job;
  index: number;
}

/** One workday of the block with the pairs available and the jobs to do. */
interface ModelDay {
  date: IsoDate;
  index: number;
  pairs: IndexedPair[];
  jobs: IndexedJob[];
}

/** The LP variable for "pair does job", with its meaning in domain terms. */
interface JobVariable {
  name: string;
  job: Job;
  pair: Pair;
}

export interface PlanModel {
  model: LinearModel;
  jobVariables: JobVariable[];
}

/** Every unordered pair of employees: 45 for 10 people. */
function allPairs(employees: readonly Employee[]): IndexedPair[] {
  return employees
    .flatMap((first, firstIndex) =>
      employees
        .slice(firstIndex + 1)
        .map((second) => ({ employeeA: first.id, employeeB: second.id })),
    )
    .map((pair, index) => ({ ...pair, index }));
}

function includes(pair: Pair, employeeId: EmployeeId): boolean {
  return pair.employeeA === employeeId || pair.employeeB === employeeId;
}

/** `u[p,d]`: pair p works together on day d. */
function workVariable(pair: IndexedPair, day: ModelDay): string {
  return `u_${String(pair.index)}_${String(day.index)}`;
}

/** `a[p,j]`: pair p does job j. */
function jobVariable(pair: IndexedPair, job: IndexedJob): string {
  return `a_${String(pair.index)}_${String(job.index)}`;
}

function modelDays(input: PlanInput): ModelDay[] {
  const pairs = allPairs(input.employees);
  const absentWorkerDays = new Set(
    input.absences.map((absence) => workerDayKey(absence.employeeId, absence.date)),
  );
  const isAvailable = (employeeId: EmployeeId, date: IsoDate) =>
    !absentWorkerDays.has(workerDayKey(employeeId, date));
  const jobs = input.jobs.map((job, index) => ({ job, index }));
  return input.workdays.map((date, index) => ({
    date,
    index,
    // 7. An absent worker's pairs get no variables that day, which fixes works[e,d] = 0.
    pairs: pairs.filter(
      (pair) => isAvailable(pair.employeeA, date) && isAvailable(pair.employeeB, date),
    ),
    jobs: jobs.filter(({ job }) => job.date === date),
  }));
}

/** 1. Every job gets exactly one pair. */
function jobConstraints(jobVariables: readonly JobVariable[]): LinearConstraint[] {
  // A job with no available pair has no variables and so no constraint; the validator
  // then reports it as unassigned.
  const variablesPerJob = Map.groupBy(jobVariables, (variable) => variable.job.id);
  return [...variablesPerJob.values()].map((variables, index) => ({
    name: `job_${String(index)}`,
    terms: variables.map((variable) => term(variable.name)),
    sense: '=',
    rightHandSide: 1,
  }));
}

function pairDayConstraints(day: ModelDay): LinearConstraint[] {
  return day.pairs.flatMap((pair) => {
    const pairDay = `${String(pair.index)}_${String(day.index)}`;
    const notWorking = term(workVariable(pair, day), -1);
    const jobTerms = (jobs: readonly IndexedJob[]) =>
      jobs.map((job) => term(jobVariable(pair, job)));
    // 2 + 3. At most one job per slot, and only on a day the pair works. The per-slot
    //    sum also covers the single-job form a[p,j] ≤ u[p,d].
    const perSlot = SLOTS.map((slot) => ({
      slot,
      slotJobs: day.jobs.filter(({ job }) => job.slot === slot),
    }))
      .filter(({ slotJobs }) => slotJobs.length > 0)
      .map(({ slot, slotJobs }): LinearConstraint => ({
        name: `slot_${slot}_${pairDay}`,
        terms: [...jobTerms(slotJobs), notWorking],
        sense: '<=',
        rightHandSide: 0,
      }));
    // 4. A working pair does at least one job.
    const busy: LinearConstraint = {
      name: `busy_${pairDay}`,
      terms: [...jobTerms(day.jobs), notWorking],
      sense: '>=',
      rightHandSide: 0,
    };
    return [...perSlot, busy];
  });
}

function workerConstraints(
  employee: Employee,
  employeeIndex: number,
  days: readonly ModelDay[],
): LinearConstraint[] {
  /** works[e,d] = Σ_{p ∋ e} u[p,d] */
  const worksOn = (day: ModelDay): LinearTerm[] =>
    day.pairs
      .filter((pair) => includes(pair, employee.id))
      .map((pair) => term(workVariable(pair, day)));

  // 5. One pair per worker per day.
  const onePairPerDay = days.map((day): LinearConstraint => ({
    name: `one_pair_${String(employeeIndex)}_${String(day.index)}`,
    terms: worksOn(day),
    sense: '<=',
    rightHandSide: 1,
  }));
  // 6. Weekly workday cap per contract.
  const weeklyCaps = [...Map.groupBy(days, (day) => mondayOf(day.date)).values()].map(
    (weekDays, weekIndex): LinearConstraint => ({
      name: `week_cap_${String(employeeIndex)}_${String(weekIndex)}`,
      terms: weekDays.flatMap(worksOn),
      sense: '<=',
      rightHandSide: CONTRACTS[employee.contractPct].maxWorkdaysPerWeek,
    }),
  );
  // An absent worker has no terms on that day; an empty "≤" constraint always holds.
  return [...onePairPerDay, ...weeklyCaps].filter((constraint) => constraint.terms.length > 0);
}

export function buildPlanModel(input: PlanInput): PlanModel {
  const days = modelDays(input);
  const jobVariables = days.flatMap((day) =>
    day.jobs.flatMap((job) =>
      day.pairs.map((pair) => ({ name: jobVariable(pair, job), job: job.job, pair })),
    ),
  );
  const workVariables = days.flatMap((day) => day.pairs.map((pair) => workVariable(pair, day)));

  return {
    model: {
      objective: [],
      constraints: [
        ...jobConstraints(jobVariables),
        ...days.flatMap(pairDayConstraints),
        ...input.employees.flatMap((employee, index) => workerConstraints(employee, index, days)),
      ],
      binaryVariables: [...workVariables, ...jobVariables.map((variable) => variable.name)],
    },
    jobVariables,
  };
}

/** The assignments chosen by the solver: every job variable set to 1. */
export function decodeAssignments(
  planModel: PlanModel,
  variableValues: Readonly<Record<string, number>>,
): Assignment[] {
  return planModel.jobVariables
    .filter((variable) => (variableValues[variable.name] ?? 0) > 0.5)
    .map(({ job, pair }) => ({
      jobId: job.id,
      employeeA: pair.employeeA,
      employeeB: pair.employeeB,
    }));
}
