<script lang="ts">
  import type { JobId } from '../lib/domain/types';
  import type { ScheduleViolation } from '../lib/domain/validator';
  import { jobsOfPlan, storedPlans } from '../lib/domain/plans';
  import { displayNamesOf } from '../lib/displayNames';
  import { appStore } from '../lib/state/appStore.svelte';
  import { strings } from '../lib/uiText';

  /** Violations of a stored plan: the draft's, or the warnings before an offer approval. */
  let { violations }: { violations: readonly ScheduleViolation[] } = $props();

  const appState = $derived(appStore.state);
  const names = $derived(displayNamesOf(appState));
  const jobsById = $derived(
    new Map(
      storedPlans(appState)
        .flatMap((plan) => jobsOfPlan(appState, plan))
        .map((job) => [job.id, job]),
    ),
  );

  function jobLabel(jobId: JobId): string {
    const job = jobsById.get(jobId);
    return job ? names.job(job) : jobId;
  }
</script>

<ul class="violations">
  {#each violations as violation, index (index)}
    <li>{strings.violations.describe(violation, names.employee, jobLabel)}</li>
  {/each}
</ul>

<style>
  .violations {
    margin: 0.25rem 0 0;
    padding-left: 1.25rem;
    color: var(--color-danger-text);
  }
</style>
