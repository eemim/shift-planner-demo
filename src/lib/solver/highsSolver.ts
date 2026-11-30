// Typed wrapper around the HiGHS WebAssembly solver.
// It has no browser-specific code, so the exact same module runs inside the Web Worker
// in the app and directly in Node for unit tests.
import loadHighs, { type Highs } from 'highs';

export interface MilpSolveOptions {
  timeLimitSeconds: number;
  /** Stop once the plan is proven within this fraction of the best possible objective. */
  relativeGap?: number;
  /** Stop once the plan is proven within this many objective points of the best possible. */
  absoluteGap?: number;
}

export type MilpSolveResult =
  | {
      kind: 'solved';
      /**
       * False when the time limit stopped the search: the solution is feasible but maybe not
       * optimal. True means optimal within the gaps.
       */
      provenOptimal: boolean;
      objectiveValue: number;
      variableValues: Record<string, number>;
    }
  | { kind: 'infeasible' }
  | { kind: 'failed'; reason: string };

export interface MilpSolver {
  /** Solves a model written in CPLEX LP format. */
  solve(lpModel: string, options: MilpSolveOptions): MilpSolveResult;
}

type HighsSolution = ReturnType<Highs['solve']>;
type SolutionColumn = HighsSolution['Columns'][string];

/**
 * Loads the WebAssembly runtime once and returns a reusable solver.
 * `locateWasm` is only needed in the browser, where the bundler decides the `.wasm` URL.
 */
export async function createMilpSolver(locateWasm?: () => string): Promise<MilpSolver> {
  const highs = await loadHighs(locateWasm ? { locateFile: locateWasm } : {});
  return {
    solve(lpModel, options) {
      const solution = highs.solve(lpModel, {
        output_flag: false,
        time_limit: options.timeLimitSeconds,
        ...(options.relativeGap === undefined ? {} : { mip_rel_gap: options.relativeGap }),
        ...(options.absoluteGap === undefined ? {} : { mip_abs_gap: options.absoluteGap }),
      });
      return toSolveResult(solution);
    },
  };
}

function toSolveResult(solution: HighsSolution): MilpSolveResult {
  switch (solution.Status) {
    case 'Optimal':
      return solvedResult(solution, true);
    case 'Time limit reached':
      // A time-limited MILP only carries values when an incumbent was found.
      return hasVariableValues(solution)
        ? solvedResult(solution, false)
        : { kind: 'failed', reason: 'Time limit reached before any feasible solution was found' };
    case 'Infeasible':
      return { kind: 'infeasible' };
    default:
      return { kind: 'failed', reason: `Solver stopped with status "${solution.Status}"` };
  }
}

function hasVariableValues(solution: HighsSolution): boolean {
  return Object.values(columnsOf(solution)).every((column) => primalValue(column) !== undefined);
}

function solvedResult(solution: HighsSolution, provenOptimal: boolean): MilpSolveResult {
  const variableValues: Record<string, number> = {};
  for (const [name, column] of Object.entries(columnsOf(solution))) {
    const value = primalValue(column);
    if (value !== undefined) {
      variableValues[name] = value;
    }
  }
  return {
    kind: 'solved',
    provenOptimal,
    objectiveValue: solution.ObjectiveValue,
    variableValues,
  };
}

/** HiGHS types `Columns` as a union of records, which `Object.entries` would widen to `any`. */
function columnsOf(solution: HighsSolution): Record<string, SolutionColumn> {
  return solution.Columns;
}

/** Columns of failed or infeasible solves carry no `Primal` value at runtime. */
function primalValue(column: SolutionColumn): number | undefined {
  const value: unknown = (column as Partial<Record<'Primal', unknown>>).Primal;
  return typeof value === 'number' ? value : undefined;
}
