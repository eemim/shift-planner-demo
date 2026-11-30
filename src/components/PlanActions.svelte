<script lang="ts">
  import { weekNumberInPeriod, type IsoDate } from '../lib/domain/dates';
  import { orderStatuses } from '../lib/domain/orderStatus';
  import { draftViolations } from '../lib/domain/planEdits';
  import { planBlockEnd } from '../lib/domain/planInput';
  import {
    approvedPlans,
    canPlanNextBlock,
    draftPlan,
    nextBlockStart,
    scheduleReminder,
  } from '../lib/domain/plans';
  import { appStore } from '../lib/state/appStore.svelte';
  import { formatDate, formatPlanWeeks, strings } from '../lib/uiText';
  import ViolationList from './ViolationList.svelte';

  const text = strings.planActions;

  const appState = $derived(appStore.state);
  const draft = $derived(draftPlan(appState));
  const publishedPlans = $derived(approvedPlans(appState));
  const blockStart = $derived(nextBlockStart(appState));
  const blockEnd = $derived(planBlockEnd(blockStart));
  const canGenerate = $derived(canPlanNextBlock(appState));
  const reminder = $derived(scheduleReminder(appState));
  const outcome = $derived(appStore.generateOutcome);
  const violations = $derived(draftViolations(appState));
  const orderMissingFromDraft = $derived(
    orderStatuses(appState).some((entry) => entry.status.kind === 'missing_from_draft'),
  );

  /** An action waiting for the office to confirm it. */
  let confirming = $state<'approve' | 'regenerate' | null>(null);

  function generate(): void {
    if (draft?.manuallyEdited) {
      confirming = 'regenerate';
    } else {
      void appStore.generateSchedule();
    }
  }

  function approve(): void {
    if (violations.length > 0) {
      confirming = 'approve';
    } else {
      appStore.approveDraft();
    }
  }

  function confirmPendingAction(): void {
    if (confirming === 'regenerate') void appStore.generateSchedule();
    if (confirming === 'approve') appStore.approveDraft();
    confirming = null;
  }

  function demoWeek(date: IsoDate): number {
    return weekNumberInPeriod(appState.periodStart, date);
  }

  function weeksLabel(startDate: IsoDate, endDate: IsoDate): string {
    return formatPlanWeeks(appState.periodStart, startDate, endDate);
  }
</script>

<section class="plan-actions" aria-labelledby="plan-actions-heading">
  <h2 id="plan-actions-heading">{text.heading}</h2>

  {#if reminder}
    <p class="reminder" role="status">
      {(reminder.draftWaiting ? text.reminderDraftWaiting : text.reminder)(
        demoWeek(reminder.startDate),
        demoWeek(reminder.endDate),
      )}
    </p>
  {/if}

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
    {:else if !canGenerate}
      <li>{text.periodPlanned}</li>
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

  {#if draft && orderMissingFromDraft}
    <p class="notice" role="status">
      {text.orderMissingFromDraft(weeksLabel(draft.startDate, draft.endDate))}
    </p>
  {/if}

  {#if violations.length > 0}
    <div class="warnings" role="status">
      {text.draftViolations(violations.length)}
      <ViolationList {violations} />
    </div>
  {/if}

  {#if confirming}
    <div class="confirm" role="alertdialog" aria-labelledby="confirm-question">
      <p id="confirm-question">
        {confirming === 'approve' ? text.confirmApprove : text.confirmRegenerate}
      </p>
      <div class="buttons">
        <button onclick={confirmPendingAction}>
          {confirming === 'approve' ? text.approveAnyway : text.regenerateAnyway}
        </button>
        <button
          onclick={() => {
            confirming = null;
          }}
        >
          {strings.cancel}
        </button>
      </div>
    </div>
  {:else}
    <div class="buttons">
      <button onclick={generate} disabled={appStore.solving || !canGenerate}>
        {appStore.solving ? text.solving : text.generate}
      </button>
      <button onclick={approve} disabled={!draft || appStore.solving}>
        {text.approve}
      </button>
    </div>
  {/if}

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

  .reminder {
    margin-top: 0;
    padding: 0.5rem 1rem;
    border: 1px solid #54aeff;
    border-left-width: 6px;
    border-radius: 6px;
    background: #ddf4ff;
    font-weight: 600;
  }

  .buttons {
    display: flex;
    gap: 0.5rem;
  }

  .notice,
  .warnings,
  .confirm {
    margin-bottom: 0.75rem;
    padding: 0.5rem 1rem;
    border: 1px solid #d4a72c;
    border-radius: 6px;
    background: #fff8c5;
  }

  .notice {
    margin-top: 0;
  }

  .confirm p {
    margin: 0 0 0.5rem;
    font-weight: 600;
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
