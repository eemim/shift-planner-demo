// Web Worker that owns the HiGHS runtime. Solving blocks the thread it runs on,
// so it happens here to keep the UI responsive.
import highsWasmUrl from 'highs/runtime?url';
import { createMilpSolver, type MilpSolver } from './highsSolver';
import type { SolveRequest, SolveResponse } from './workerMessages';

let solverPromise: Promise<MilpSolver> | undefined;

function getSolver(): Promise<MilpSolver> {
  solverPromise ??= createMilpSolver(() => highsWasmUrl);
  return solverPromise;
}

self.addEventListener('message', (event: MessageEvent<SolveRequest>) => {
  void handleSolveRequest(event.data).then((response) => {
    self.postMessage(response);
  });
});

async function handleSolveRequest(request: SolveRequest): Promise<SolveResponse> {
  try {
    const solver = await getSolver();
    const result = solver.solve(request.lpModel, request.options);
    return { requestId: request.requestId, ok: true, result };
  } catch (error) {
    return { requestId: request.requestId, ok: false, error: String(error) };
  }
}
