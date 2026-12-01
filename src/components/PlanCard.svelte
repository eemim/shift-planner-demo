<script lang="ts">
  import type { OfficeTask } from '../lib/domain/officeTasks';
  import { draftViolations } from '../lib/domain/planEdits';
  import { displayNamesOf } from '../lib/displayNames';
  import { appStore } from '../lib/state/appStore.svelte';
  import { formatDate, formatList, formatPlanWeeks, strings } from '../lib/uiText';
  import GenerateOutcome from './GenerateOutcome.svelte';
  import TaskCard from './TaskCard.svelte';
  import ViolationList from './ViolationList.svelte';

  /** The schedule task: plan the next block, or approve the draft of it. */
  let { task }: { task: Extract<OfficeTask, { kind: 'plan_next_block' | 'approve_draft' }> } =
    $props();

  const text = strings.planCard;

  const appState = $derived(appStore.state);
  const names = $derived(displayNamesOf(appState));
  const violations = $derived(draftViolations(appState));
  const firstBlock = $derived(appState.plans.length === 0);
  const title = $derived.by(() => {
    if (task.kind === 'approve_draft') {
      return text.draftTitle(weeksOf(task.plan.startDate, task.plan.endDate));
    }
    const weeks = weeksOf(task.startDate, task.endDate);
    return firstBlock ? text.firstBlockTitle(weeks) : text.nextBlockTitle(weeks);
  });

  /** An action waiting for the office to confirm it. */
  let confirming = $state<'approve' | 'regenerate' | null>(null);

  function weeksOf(startDate: string, endDate: string): string {
    return formatPlanWeeks(appState.periodStart, startDate, endDate);
  }

  function generate(): void {
    if (task.kind === 'approve_draft' && task.plan.manuallyEdited) {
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
</script>

<TaskCard tone="info" label={strings.todo.label.schedule} {title}>
  {#if task.kind === 'plan_next_block'}
    <p>
      {(firstBlock ? text.firstBlockBody : text.nextBlockBody)(
        formatDate(task.startDate),
        formatDate(task.endDate),
      )}
    </p>
  {:else}
    <p>{text.draftBody(task.plan.version, formatDate(task.plan.createdAt))}</p>
    {#if task.ordersMissing.length > 0}
      <p class="callout callout-warning" role="status">
        {text.ordersMissingFromDraft(formatList(task.ordersMissing.map(names.order)))}
      </p>
    {/if}
    {#if violations.length > 0}
      <div class="callout callout-warning" role="status">
        {text.draftViolations(violations.length)}
        <ViolationList {violations} />
      </div>
    {/if}
  {/if}

  <GenerateOutcome />

  {#if confirming}
    <div class="callout callout-warning" role="alertdialog" aria-labelledby="confirm-question">
      <p id="confirm-question" class="question">
        {confirming === 'approve' ? text.confirmApprove : text.confirmRegenerate}
      </p>
      <div class="buttons">
        <button class="button-primary" onclick={confirmPendingAction}>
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
  {:else if task.kind === 'plan_next_block'}
    <div class="buttons">
      <button class="button-primary" onclick={generate} disabled={appStore.solving}>
        {appStore.solving ? strings.generating.solving : strings.generating.button}
      </button>
    </div>
  {:else}
    <div class="buttons">
      <button class="button-primary" onclick={approve} disabled={appStore.solving}>
        {text.approve}
      </button>
      <button onclick={generate} disabled={appStore.solving}>
        {appStore.solving ? strings.generating.solving : text.generateAgain}
      </button>
    </div>
  {/if}
</TaskCard>

<style>
  .question {
    font-weight: 600;
  }
</style>
