// Shared fixtures for schedule tests: six of the seed employees, and helpers that build
// jobs, assignments and published plans. Demo week 1 starts on Mon 2026-10-05.
import { isoWeekday, type IsoDate } from '../../src/lib/domain/dates';
import { jobId } from '../../src/lib/domain/jobs';
import { approvePlan, draftPlan, storeDraftPlan } from '../../src/lib/domain/plans';
import type {
  AppState,
  Assignment,
  Customer,
  Employee,
  EmployeeId,
  Job,
  Slot,
  Weekday,
} from '../../src/lib/domain/types';

// The seed's ids. The contracts below are chosen for the tests: Veikko is 80% in the seed.
export const PETRI = 'emp-01';
export const JAKE = 'emp-02';
export const TOMMI = 'emp-04';
export const VEIKKO = 'emp-06';
export const LEENA = 'emp-07';
export const ANNA = 'emp-09';

export const EMPLOYEES: Employee[] = [
  { id: PETRI, name: 'Petri', contractPct: 100 },
  { id: JAKE, name: 'Jake', contractPct: 100 },
  { id: TOMMI, name: 'Tommi', contractPct: 100 },
  { id: VEIKKO, name: 'Veikko', contractPct: 100 },
  { id: LEENA, name: 'Leena', contractPct: 80 },
  { id: ANNA, name: 'Anna', contractPct: 60 },
];

export function job(date: IsoDate, slot: Slot, customerId = 'cust-01'): Job {
  return { id: jobId(customerId, date, slot), customerId, date, slot };
}

export function assign(assignedJob: Job, employeeA: EmployeeId, employeeB: EmployeeId): Assignment {
  return { jobId: assignedJob.id, employeeA, employeeB };
}

export interface Schedule {
  jobs: Job[];
  assignments: Assignment[];
}

/** Normal 8 h workdays: the pair does an AM and a PM cleaning of the customer on each date. */
export function fullDays(
  dates: readonly IsoDate[],
  employeeA: EmployeeId,
  employeeB: EmployeeId,
  customerId = 'cust-01',
): Schedule {
  const jobs = dates.flatMap((date) => [job(date, 'AM', customerId), job(date, 'PM', customerId)]);
  return { jobs, assignments: jobs.map((dayJob) => assign(dayJob, employeeA, employeeB)) };
}

export function combine(...schedules: Schedule[]): Schedule {
  return {
    jobs: schedules.flatMap((schedule) => schedule.jobs),
    assignments: schedules.flatMap((schedule) => schedule.assignments),
  };
}

/** `perSlot` weekly customers in every slot of the week, e.g. `cust-1AM-1` on Mondays. */
export function weeklyCustomersInEverySlot(perSlot: number): Customer[] {
  return ([1, 2, 3, 4, 5] as Weekday[]).flatMap((weekday) =>
    (['AM', 'PM'] as const).flatMap((slot) =>
      Array.from({ length: perSlot }, (_, number) => ({
        id: `cust-${String(weekday)}${slot}-${String(number + 1)}`,
        name: 'Virtanen',
        address: 'osoite_example1',
        frequency: 'weekly' as const,
        weekday,
        slot,
      })),
    ),
  );
}

/** The job of weekly customer `cust-<weekday><slot>-<number>` (`weeklyCustomersInEverySlot`). */
export function weeklyJob(date: IsoDate, slot: Slot, number = 1): Job {
  return job(date, slot, `cust-${String(isoWeekday(date))}${slot}-${String(number)}`);
}

/** The pair cleans weekly customer `number`'s AM and PM jobs on the date. */
export function weeklyFullDay(
  date: IsoDate,
  employeeA: EmployeeId,
  employeeB: EmployeeId,
  number = 1,
): Assignment[] {
  return [
    assign(weeklyJob(date, 'AM', number), employeeA, employeeB),
    assign(weeklyJob(date, 'PM', number), employeeA, employeeB),
  ];
}

// Demo week 1, the start of the leveling period.
export const MON = '2026-10-05';
export const TUE = '2026-10-06';
export const WED = '2026-10-07';
export const THU = '2026-10-08';
export const FRI = '2026-10-09';
export const WEEK_1 = [MON, TUE, WED, THU, FRI];

/** The first plan block: demo weeks 1–3. */
export const BLOCK_1 = { startDate: MON, endDate: '2026-10-25' };

/** The second plan block: demo weeks 4–6. */
export const BLOCK_2 = { startDate: '2026-10-26', endDate: '2026-11-15' };

/** The state with the assignments generated and approved as block 1. */
export function withPublishedBlock(state: AppState, assignments: readonly Assignment[]): AppState {
  const drafted = storeDraftPlan(state, BLOCK_1, assignments);
  return approvePlan(drafted, draftPlan(drafted)?.id ?? '');
}
