<script lang="ts">
  import type { MilpSolveResult } from '../lib/solver/highsSolver';
  import { solveMilpInWorker } from '../lib/solver/solverClient';
  import { toyMilpModel } from '../lib/solver/toyProblem';
  import { strings } from '../lib/uiText';

  const text = strings.solverCheck;

  let running = $state(false);
  let result = $state<MilpSolveResult | undefined>();
  let errorMessage = $state<string | undefined>();

  async function runTestSolve(): Promise<void> {
    running = true;
    result = undefined;
    errorMessage = undefined;
    try {
      result = await solveMilpInWorker(toyMilpModel, { timeLimitSeconds: 5 });
    } catch (error) {
      errorMessage = String(error);
    } finally {
      running = false;
    }
  }
</script>

<section>
  <h2>{text.heading}</h2>
  <p>{text.description}</p>
  <button onclick={runTestSolve} disabled={running}>
    {running ? text.running : text.runButton}
  </button>

  {#if result?.kind === 'solved'}
    <p class="success">{result.provenOptimal ? text.optimal : text.feasible}</p>
    <dl>
      <dt>{text.objective}</dt>
      <dd>{result.objectiveValue}</dd>
      <dt>{text.variables}</dt>
      <dd>
        {Object.entries(result.variableValues)
          .map(([name, value]) => `${name} = ${String(value)}`)
          .join(', ')}
      </dd>
    </dl>
  {:else if result?.kind === 'infeasible'}
    <p class="problem">{text.infeasible}</p>
  {:else if result?.kind === 'failed'}
    <p class="problem">{text.failed}: {result.reason}</p>
  {/if}

  {#if errorMessage}
    <p class="problem">{text.failed}: {errorMessage}</p>
  {/if}
</section>

<style>
  .success {
    color: #1a7f37;
  }

  .problem {
    color: #cf222e;
  }

  dt {
    font-weight: 600;
  }
</style>
