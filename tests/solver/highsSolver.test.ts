import { beforeAll, describe, expect, it } from 'vitest';
import { createMilpSolver, type MilpSolver } from '../../src/lib/solver/highsSolver';

// Optimum: x = 3, y = 1, objective 11.
const smallIntegerProgram = `Maximize
 obj: 3 x + 2 y
Subject To
 c1: x + y <= 4
 c2: x + 3 y <= 6
Bounds
 0 <= x <= 3
 y >= 0
General
 x y
End
`;

let solver: MilpSolver;

beforeAll(async () => {
  solver = await createMilpSolver();
});

describe('HiGHS solver wrapper', () => {
  it('finds the proven optimum of an integer program', () => {
    const result = solver.solve(smallIntegerProgram, { timeLimitSeconds: 5 });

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
