// All user-facing UI strings live here so a Finnish translation can be added in one place.
export const strings = {
  appTitle: 'Cleaning shift planner',
  appSubtitle: 'Demo – schedule planning for a house-cleaning team',
  solverCheck: {
    heading: 'Solver check',
    description: 'Solves a small test problem with HiGHS in a Web Worker.',
    runButton: 'Run test solve',
    running: 'Solving…',
    optimal: 'Optimal solution found',
    feasible: 'Feasible solution found (time limit reached)',
    infeasible: 'The problem has no solution',
    failed: 'Solver failed',
    objective: 'Objective value',
    variables: 'Variables',
  },
} as const;
