import { describe, expect, it } from 'vitest';
import { buildPlanInput } from '../../src/lib/domain/planInput';
import type { Absence } from '../../src/lib/domain/types';
import { validateSchedule } from '../../src/lib/domain/validator';
import { createMilpSolver } from '../../src/lib/solver/highsSolver';
import { pairPlannedWorkers } from '../../src/lib/solver/pairing';
import type { PlannedWorkday } from '../../src/lib/solver/planModel';
import {
  ANNA,
  EMPLOYEES,
  JAKE,
  job,
  LEENA,
  PETRI,
  TOMMI,
  VEIKKO,
  weeklyCustomersInEverySlot,
} from '../domain/scheduleFixtures';
import { solveWorkdays } from './planFixtures';

const MONDAY = '2026-10-05';

describe('Workers who clean the same slots are paired for the whole day', () => {
  it('pairs full-day workers together and single-slot workers by slot', () => {
    const workdays: PlannedWorkday[] = [
      { employeeId: PETRI, date: MONDAY, slots: ['AM', 'PM'] },
      { employeeId: TOMMI, date: MONDAY, slots: ['AM'] },
      { employeeId: LEENA, date: MONDAY, slots: ['PM'] },
      { employeeId: JAKE, date: MONDAY, slots: ['AM', 'PM'] },
      { employeeId: VEIKKO, date: MONDAY, slots: ['AM'] },
      { employeeId: ANNA, date: MONDAY, slots: ['PM'] },
    ];
    const jobs = [
      job(MONDAY, 'AM', 'cust-01'),
      job(MONDAY, 'AM', 'cust-02'),
      job(MONDAY, 'PM', 'cust-03'),
      job(MONDAY, 'PM', 'cust-04'),
    ];

    expect(pairPlannedWorkers(workdays, jobs)).toEqual([
      { jobId: 'cust-01:2026-10-05:AM', employeeA: PETRI, employeeB: JAKE },
      { jobId: 'cust-02:2026-10-05:AM', employeeA: TOMMI, employeeB: VEIKKO },
      { jobId: 'cust-03:2026-10-05:PM', employeeA: PETRI, employeeB: JAKE },
      { jobId: 'cust-04:2026-10-05:PM', employeeA: LEENA, employeeB: ANNA },
    ]);
  });
});

describe('The paired solver plan passes the validator', () => {
  it('has no hard-rule violations for 3 weeks with a sick worker', async () => {
    const absences = ['2026-10-12', '2026-10-13', '2026-10-14'].map((date): Absence => ({
      employeeId: TOMMI,
      date,
      type: 'sick',
      creditedHours: 0,
    }));
    const input = buildPlanInput(
      {
        periodStart: MONDAY,
        employees: EMPLOYEES,
        customers: weeklyCustomersInEverySlot(2),
        orders: [],
        approvedAssignments: [],
        absences,
      },
      MONDAY,
    );
    const workdays = solveWorkdays(await createMilpSolver(), input);
    const assignments = pairPlannedWorkers(workdays, input.jobs);

    expect(assignments).toHaveLength(input.jobs.length);
    expect(
      validateSchedule({ employees: EMPLOYEES, jobs: input.jobs, assignments, absences }),
    ).toEqual([]);
  });
});
