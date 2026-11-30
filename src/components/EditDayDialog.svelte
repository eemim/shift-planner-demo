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
  import DayCell from './DayCell.svelte';
  import ViolationList from './ViolationList.svelte';

  /** One employee's day in the draft, as the schedule grid shows it. */
  let { employeeId, day, onclose }: { employeeId: EmployeeId; day: PlanDay; onclose: () => void } =
    $props();

  const text = strings.editDialog;

  let dialog: HTMLDialogElement;
  let edit = $state.raw<DraftEdit | null>(null);

  const appState = $derived(appStore.state);
  const names = $derived(displayNamesOf(appState));
  const pairsToday = $derived(draftPairsOn(appState, day.date));
  const otherEmployees = $derived(
    appState.employees.filter((employee) => employee.id !== employeeId),
  );
  const otherPairs = $derived(
    pairsToday.filter((pair) => pair.employeeA !== employeeId && pair.employeeB !== employeeId),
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

  /** Who the employee works with that day in the draft, or null when they are off. */
  function partnerOf(otherEmployeeId: EmployeeId): string | null {
    const pair = pairsToday.find(
      (candidate) =>
        candidate.employeeA === otherEmployeeId || candidate.employeeB === otherEmployeeId,
    );
    if (!pair) return null;
    return names.employee(pair.employeeA === otherEmployeeId ? pair.employeeB : pair.employeeA);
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

  function summaryOf(chosen: DraftEdit): string {
    if (chosen.kind === 'swap_workers') {
      return text.swapSummary(
        names.employee(chosen.employeeId),
        names.employee(chosen.otherEmployeeId),
        formatShortDate(chosen.date),
      );
    }
    const job = day.kind === 'work' ? day.jobs.find((dayJob) => dayJob.id === chosen.jobId) : null;
    return text.moveSummary(job ? names.job(job) : chosen.jobId, pairLabel(chosen.toPair));
  }

  function apply(): void {
    if (edit) appStore.editDraft(edit);
    dialog.close();
  }
</script>

<dialog
  bind:this={dialog}
  {onclose}
  aria-labelledby="edit-day-title"
  onclick={(event) => {
    // A click on the backdrop lands on the dialog itself, not on its content.
    if (event.target === dialog) dialog.close();
  }}
>
  <header>
    <div>
      <p class="kicker">{text.kicker}</p>
      <h2 id="edit-day-title">
        {text.title(names.employee(employeeId), formatShortDate(day.date))}
      </h2>
    </div>
    <button
      class="close"
      aria-label={strings.close}
      onclick={() => {
        dialog.close();
      }}
    >
      ✕
    </button>
  </header>

  <div class="current">
    <span class="current-label">{text.current}</span>
    <div><DayCell {day} /></div>
  </div>

  <section>
    <h3><span class="step">1</span>{text.swapHeading}</h3>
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
          <option value={employee.id}>
            {text.swapOption(employee.name, partnerOf(employee.id))}
          </option>
        {/each}
      </select>
    </label>
  </section>

  {#if day.kind === 'work' && otherPairs.length > 0}
    <section>
      <h3><span class="step">2</span>{text.moveHeading}</h3>
      <p class="help">{text.moveHelp}</p>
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
    <section class="result">
      <h3>{text.result}</h3>
      <p class="summary">{summaryOf(edit)}</p>
      <div
        class="callout"
        class:callout-success={previewViolations.length === 0}
        class:callout-warning={previewViolations.length > 0}
        role="status"
      >
        {#if previewViolations.length === 0}
          ✓ {text.noRuleBroken}
        {:else}
          {text.rulesBroken}
          <ViolationList violations={previewViolations} />
        {/if}
      </div>
    </section>
  {/if}

  <footer>
    <button
      onclick={() => {
        dialog.close();
      }}
    >
      {strings.cancel}
    </button>
    <button
      class:button-primary={previewViolations.length === 0}
      class:button-danger={previewViolations.length > 0}
      onclick={apply}
      disabled={!edit}
    >
      {previewViolations.length > 0 ? text.applyAnyway : text.apply}
    </button>
  </footer>
</dialog>

<style>
  dialog {
    width: min(34rem, calc(100vw - 2rem));
    padding: 0;
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    box-shadow: 0 12px 32px rgb(31 35 40 / 20%);
  }

  dialog::backdrop {
    background: rgb(0 0 0 / 30%);
  }

  header,
  .current,
  section,
  footer {
    padding: var(--space-4) var(--space-5);
  }

  header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-3);
    padding-bottom: var(--space-2);
  }

  .kicker {
    margin: 0;
    font-size: var(--font-size-xs);
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--color-warning);
  }

  h2 {
    margin: 0;
    font-size: var(--font-size-lg);
  }

  .close {
    padding: 0.1rem 0.5rem;
    border-color: transparent;
    background: none;
  }

  .current {
    display: flex;
    gap: var(--space-4);
    margin: 0 var(--space-5);
    padding: var(--space-3);
    border-radius: var(--radius-small);
    background: var(--color-surface-subtle);
    font-size: var(--font-size-sm);
  }

  .current-label {
    font-size: var(--font-size-xs);
    font-weight: 600;
    text-transform: uppercase;
    color: var(--color-text-muted);
  }

  section + section {
    border-top: 1px solid var(--color-border-subtle);
  }

  h3 {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: 0 0 var(--space-1);
    font-size: var(--font-size-base);
  }

  .step {
    display: inline-grid;
    place-items: center;
    width: 1.4rem;
    height: 1.4rem;
    border-radius: var(--radius-pill);
    background: var(--color-accent-subtle);
    color: var(--color-accent);
    font-size: var(--font-size-xs);
  }

  .help {
    margin: 0 0 var(--space-3);
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);
  }

  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin-bottom: var(--space-3);
    font-size: var(--font-size-sm);
    font-weight: 500;
  }

  select {
    width: 100%;
  }

  .result {
    background: var(--color-surface-subtle);
  }

  .summary {
    margin: 0 0 var(--space-2);
    font-weight: 500;
  }

  .result .callout {
    font-size: var(--font-size-sm);
  }

  footer {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
    border-top: 1px solid var(--color-border-subtle);
  }
</style>
