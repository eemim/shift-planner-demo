// Message shapes exchanged between the app and the solver Web Worker.
import type { MilpSolveOptions, MilpSolveResult } from './highsSolver';

export interface SolveRequest {
  requestId: number;
  lpModel: string;
  options: MilpSolveOptions;
}

export type SolveResponse =
  | { requestId: number; ok: true; result: MilpSolveResult }
  | { requestId: number; ok: false; error: string };
