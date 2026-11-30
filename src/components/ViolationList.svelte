<script lang="ts">
  import type { ScheduleViolation } from '../lib/domain/validator';
  import { draftPlan, jobsOfPlan } from '../lib/domain/plans';
  import { displayNamesOf } from '../lib/displayNames';
  import { appStore } from '../lib/state/appStore.svelte';
  import { strings } from '../lib/uiText';

  /** Violations of the current draft, as `draftViolations` reports them. */
  let { violations }: { violations: readonly ScheduleViolation[] } = $props();

  const appState = $derived(appStore.state);
  const names = $derived(displayNamesOf(appState));
  const draft = $derived(draftPlan(appState));
  const jobsById = $derived(
    new Map((draft ? jobsOfPlan(appState, draft) : []).map((job) => [job.id, job])),
  );

  function jobLabel(jobId: string): string {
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
    color: #82071e;
  }
</style>
