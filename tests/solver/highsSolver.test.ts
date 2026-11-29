import { beforeAll, describe, expect, it } from 'vitest';
import { createMilpSolver, type MilpSolver } from '../../src/lib/solver/highsSolver';
import { toyMilpModel } from '../../src/lib/solver/toyProblem';

let solver: MilpSolver;

beforeAll(async () => {
  solver = await createMilpSolver();
});

describe('HiGHS solver wrapper', () => {
  it('finds the proven optimum of an integer program', () => {
    const result = solver.solve(toyMilpModel, { timeLimitSeconds: 5 });

    expect(result).toEqual({
      kind: 'solved',
      provenOptimal: true,
      objectiveValue: 11,
      variableValues: { x: 3, y: 1 },
    });
  });

  it('reports an infeasible model instead of returning values', () => {
    const contradictoryModel = `Minimize
 obj: x
Subject To
 low: x >= 5
 high: x <= 2
End
`;

    expect(solver.solve(contradictoryModel, { timeLimitSeconds: 5 })).toEqual({
      kind: 'infeasible',
    });
  });
});
