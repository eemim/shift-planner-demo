// Message shapes exchanged between the app and the solver Web Worker.
import type { PlanInput } from '../domain/planInput';
import type { PlanResult } from './solvePlan';

export interface SolveRequest {
  requestId: number;
  input: PlanInput;
}

/** `PlanResult` covers every planning outcome; `ok: false` means the worker itself failed. */
export type SolveResponse =
  | { requestId: number; ok: true; result: PlanResult }
  | { requestId: number; ok: false; error: string };
