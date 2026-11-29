// Main-thread entry point to the solver: sends models to the Web Worker
// and turns its replies back into promises.
import type { MilpSolveOptions, MilpSolveResult } from './highsSolver';
import type { SolveRequest, SolveResponse } from './workerMessages';

interface PendingRequest {
  resolve: (result: MilpSolveResult) => void;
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
  }
  return worker;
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

export function solveMilpInWorker(
  lpModel: string,
  options: MilpSolveOptions,
): Promise<MilpSolveResult> {
  const requestId = nextRequestId++;
  const request: SolveRequest = { requestId, lpModel, options };
  return new Promise((resolve, reject) => {
    pendingRequests.set(requestId, { resolve, reject });
    getWorker().postMessage(request);
  });
}
