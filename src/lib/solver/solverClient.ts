// Main-thread entry point to the solver: sends planning inputs to the Web Worker and turns
// its replies back into promises. This is the app's only way to plan, so the solver could
// move to a server behind the same `solve` signature.
import type { PlanInput } from '../domain/planInput';
import type { PlanResult } from './solvePlan';
import type { SolveRequest, SolveResponse } from './workerMessages';

interface PendingRequest {
  resolve: (result: PlanResult) => void;
  reject: (error: Error) => void;
}

let worker: Worker | undefined;
let nextRequestId = 1;
const pendingRequests = new Map<number, PendingRequest>();

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./solver.worker.ts', import.meta.url), { type: 'module' });
    worker.addEventListener('message', (event: MessageEvent<SolveResponse>) => {
      settleRequest(event.data);
    });
    worker.addEventListener('error', (event) => {
      failWorker(event.message || 'The solver could not be started.');
    });
  }
  return worker;
}

/**
 * The worker itself failed (e.g. its script or the solver did not load), so no reply will
 * come: every waiting request fails, and the next request starts a fresh worker.
 */
function failWorker(reason: string): void {
  worker?.terminate();
  worker = undefined;
  for (const pending of pendingRequests.values()) {
    pending.reject(new Error(reason));
  }
  pendingRequests.clear();
}

function settleRequest(response: SolveResponse): void {
  const pending = pendingRequests.get(response.requestId);
  if (!pending) {
    return;
  }
  pendingRequests.delete(response.requestId);
  if (response.ok) {
    pending.resolve(response.result);
  } else {
    pending.reject(new Error(response.error));
  }
}

/** Plans one block in the Web Worker. Rejects only if the worker itself fails. */
export function solve(input: PlanInput): Promise<PlanResult> {
  const requestId = nextRequestId++;
  const request: SolveRequest = { requestId, input };
  return new Promise((resolve, reject) => {
    pendingRequests.set(requestId, { resolve, reject });
    getWorker().postMessage(request);
  });
}
