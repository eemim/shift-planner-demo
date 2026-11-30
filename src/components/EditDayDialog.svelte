<script lang="ts">
  import type { PlanDay } from '../lib/domain/planSummary';
  import {
    draftPairsOn,
    draftViolations,
    editDraft,
    type DraftEdit,
  } from '../lib/domain/planEdits';
  import type { EmployeeId, Pair } from '../lib/domain/types';
  import { displayNamesOf } from '../lib/displayNames';
  import { appStore } from '../lib/state/appStore.svelte';
  import { formatShortDate, strings } from '../lib/uiText';
  import ViolationList from './ViolationList.svelte';

  /** One employee's day in the draft, as the schedule grid shows it. */
  let { employeeId, day, onclose }: { employeeId: EmployeeId; day: PlanDay; onclose: () => void } =
    $props();

  const text = strings.editDialog;

  let dialog: HTMLDialogElement;
  let edit = $state.raw<DraftEdit | null>(null);

  const appState = $derived(appStore.state);
  const names = $derived(displayNamesOf(appState));
  const otherEmployees = $derived(
    appState.employees.filter((employee) => employee.id !== employeeId),
  );
  const otherPairs = $derived(
    draftPairsOn(appState, day.date).filter(
      (pair) => pair.employeeA !== employeeId && pair.employeeB !== employeeId,
    ),
  );
  const previewViolations = $derived(edit ? draftViolations(editDraft(appState, edit)) : []);

  $effect(() => {
    dialog.showModal();
  });

  function isSamePair(first: Pair, second: Pair): boolean {
    return first.employeeA === second.employeeA && first.employeeB === second.employeeB;
  }

  function pairLabel(pair: Pair): string {
    return text.pair(names.employee(pair.employeeA), names.employee(pair.employeeB));
  }

  /** The option chosen in a job's move list: the target pair's index, or '' for none. */
  function selectedPairIndex(jobId: string): string {
    if (edit?.kind !== 'move_job' || edit.jobId !== jobId) return '';
    const { toPair } = edit;
    return String(otherPairs.findIndex((pair) => isSamePair(pair, toPair)));
  }

  function chooseSwap(otherEmployeeId: string): void {
    edit = otherEmployeeId
      ? { kind: 'swap_workers', date: day.date, employeeId, otherEmployeeId }
      : null;
  }

  function chooseMove(jobId: string, pairIndex: string): void {
    const toPair = otherPairs[Number(pairIndex)];
    edit = pairIndex && toPair ? { kind: 'move_job', jobId, toPair } : null;
  }

  function apply(): void {
    if (edit) appStore.editDraft(edit);
    dialog.close();
  }
</script>

<dialog bind:this={dialog} {onclose} aria-labelledby="edit-day-title">
  <h3 id="edit-day-title">{text.title(names.employee(employeeId), formatShortDate(day.date))}</h3>

  <section>
    <h4>{text.swapHeading}</h4>
    <p class="help">{text.swapHelp}</p>
    <label>
      {text.swapWith}
      <select
        value={edit?.kind === 'swap_workers' ? edit.otherEmployeeId : ''}
        onchange={(event) => {
          chooseSwap(event.currentTarget.value);
        }}
      >
        <option value="">{text.choose}</option>
        {#each otherEmployees as employee (employee.id)}
          <option value={employee.id}>{employee.name}</option>
        {/each}
      </select>
    </label>
  </section>

  {#if day.kind === 'work' && otherPairs.length > 0}
    <section>
      <h4>{text.moveHeading}</h4>
      {#each day.jobs as job (job.id)}
        <label>
          {text.moveJob(names.job(job))}
          <select
            value={selectedPairIndex(job.id)}
            onchange={(event) => {
              chooseMove(job.id, event.currentTarget.value);
            }}
          >
            <option value="">{text.choose}</option>
            {#each otherPairs as pair, index (pairLabel(pair))}
              <option value={String(index)}>{pairLabel(pair)}</option>
            {/each}
          </select>
        </label>
      {/each}
    </section>
  {/if}

  {#if edit}
    <div
      class="callout preview"
      class:callout-success={previewViolations.length === 0}
      class:callout-danger={previewViolations.length > 0}
      role="status"
    >
      {#if previewViolations.length === 0}
        {text.noRuleBroken}
      {:else}
        {text.rulesBroken}
        <ViolationList violations={previewViolations} />
      {/if}
    </div>
  {/if}

  <div class="buttons">
    <button class="button-primary" onclick={apply} disabled={!edit}>
      {previewViolations.length > 0 ? text.applyAnyway : text.apply}
    </button>
    <button
      onclick={() => {
        dialog.close();
      }}
    >
      {strings.cancel}
    </button>
  </div>
</dialog>

<style>
  dialog {
    max-width: 32rem;
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    padding: var(--space-4) var(--space-5);
    box-shadow: var(--shadow-card);
  }

  dialog::backdrop {
    background: rgb(0 0 0 / 30%);
  }

  h3 {
    margin-top: 0;
  }

  h4 {
    margin: var(--space-4) 0 var(--space-1);
  }

  .help {
    margin: 0 0 var(--space-2);
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
  }

  label {
    display: block;
    margin-bottom: var(--space-2);
  }

  select {
    margin-left: var(--space-2);
  }

  .preview {
    margin-top: var(--space-4);
  }

  .buttons {
    display: flex;
    gap: var(--space-2);
    margin-top: var(--space-4);
  }
</style>
