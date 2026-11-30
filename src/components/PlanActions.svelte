<script lang="ts">
  import { weekNumberInPeriod, type IsoDate } from '../lib/domain/dates';
  import { planBlockEnd } from '../lib/domain/planInput';
  import { approvedPlans, draftPlan, nextBlockStart } from '../lib/domain/plans';
  import { appStore } from '../lib/state/appStore.svelte';
  import { formatDate, strings } from '../lib/uiText';

  const text = strings.planActions;

  const state = $derived(appStore.state);
  const draft = $derived(draftPlan(state));
  const publishedPlans = $derived(approvedPlans(state));
  const blockStart = $derived(nextBlockStart(state));
  const blockEnd = $derived(planBlockEnd(blockStart));
  const outcome = $derived(appStore.generateOutcome);

  function weeksLabel(startDate: IsoDate, endDate: IsoDate): string {
    return text.weeks(
      weekNumberInPeriod(state.periodStart, startDate),
      weekNumberInPeriod(state.periodStart, endDate),
    );
  }
</script>

<section class="plan-actions" aria-labelledby="plan-actions-heading">
  <h2 id="plan-actions-heading">{text.heading}</h2>

  <ul class="status">
    {#each publishedPlans as plan (plan.id)}
      <li>
        {text.approved(weeksLabel(plan.startDate, plan.endDate), formatDate(plan.approvedAt))}
      </li>
    {/each}
    {#if draft}
      <li class="draft">
        {text.draft(
          weeksLabel(draft.startDate, draft.endDate),
          draft.version,
          formatDate(draft.createdAt),
        )}
      </li>
    {:else}
      <li>
        {text.nextBlock(
          weeksLabel(blockStart, blockEnd),
          formatDate(blockStart),
          formatDate(blockEnd),
        )}
      </li>
    {/if}
  </ul>

  <div class="buttons">
    <button onclick={appStore.generateSchedule} disabled={appStore.solving}>
      {appStore.solving ? text.solving : text.generate}
    </button>
    <button onclick={appStore.approveDraft} disabled={!draft || appStore.solving}>
      {text.approve}
    </button>
  </div>

  {#if outcome}
    <div class="outcome" class:problem={outcome.kind !== 'planned'} role="status">
      {#if outcome.kind === 'planned'}
        {outcome.provenOptimal ? text.outcome.planned : text.outcome.plannedNotProven}
      {:else if outcome.kind === 'infeasible'}
        {text.outcome.infeasible}
        <ul>
          {#each outcome.reasons as reason, index (index)}
            <li>{text.infeasibilityReason(reason)}</li>
          {/each}
        </ul>
      {:else if outcome.kind === 'invalid'}
        {text.outcome.invalid}
      {:else if outcome.kind === 'failed'}
        {text.outcome.failed(outcome.reason)}
      {:else}
        {text.outcome.outdated}
      {/if}
    </div>
  {/if}
</section>

<style>
  .plan-actions {
    margin-top: 1rem;
  }

  .status {
    margin: 0 0 0.75rem;
    padding-left: 1.25rem;
  }

  .draft {
    font-weight: 600;
  }

  .buttons {
    display: flex;
    gap: 0.5rem;
  }

  .outcome {
    margin-top: 0.75rem;
    padding: 0.5rem 1rem;
    border: 1px solid #4ac26b;
    border-radius: 6px;
    background: #dafbe1;
  }

  .outcome.problem {
    border-color: #d1242f;
    background: #ffebe9;
  }
</style>
