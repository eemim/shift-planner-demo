<script lang="ts">
  import { mondayOf, workdaysInRange, type IsoDate } from '../lib/domain/dates';
  import type { PlanDay } from '../lib/domain/planSummary';
  import { planOnDisplay, storedPlans, summarizeStoredPlan } from '../lib/domain/plans';
  import type { EmployeeId, PlanId } from '../lib/domain/types';
  import { displayNamesOf } from '../lib/displayNames';
  import { appStore } from '../lib/state/appStore.svelte';
  import {
    formatContract,
    formatDemoWeek,
    formatPlanWeeks,
    formatShortDate,
    strings,
  } from '../lib/uiText';
  import EditDayDialog from './EditDayDialog.svelte';

  const text = strings.scheduleGrid;

  const appState = $derived(appStore.state);
  const plans = $derived(storedPlans(appState));
  /** Changes when a plan is added, replaced or approved; not when the clock moves. */
  const plansKey = $derived(plans.map((plan) => `${plan.id}:${plan.status}`).join(','));

  /**
   * The tab the office picked, remembered with the plans it was picked from. Once a plan
   * is added, replaced or approved, the grid goes back to the plan to look at first.
   */
  let chosenTab = $state.raw<{ planId: PlanId; plansKey: string } | null>(null);
  const plan = $derived(
    (chosenTab?.plansKey === plansKey
      ? plans.find((stored) => stored.id === chosenTab?.planId)
      : undefined) ?? planOnDisplay(appState),
  );
  const workdays = $derived(plan ? workdaysInRange(plan.startDate, plan.endDate) : []);
  const weeks = $derived([...Map.groupBy(workdays, (date) => mondayOf(date))]);
  const daysByEmployee = $derived(
    new Map(
      (plan ? summarizeStoredPlan(appState, plan) : []).map((summary) => [
        summary.employeeId,
        new Map(summary.days.map((day) => [day.date, day])),
      ]),
    ),
  );
  const names = $derived(displayNamesOf(appState));
  const editable = $derived(plan?.status === 'draft');

  let editing = $state.raw<{ employeeId: EmployeeId; day: PlanDay } | null>(null);

  function dayOf(employeeId: EmployeeId, date: IsoDate): PlanDay | undefined {
    return daysByEmployee.get(employeeId)?.get(date);
  }
</script>

{#snippet dayContent(day: PlanDay)}
  {#if day.kind === 'work'}
    {#each day.jobs as job (job.id)}
      <div>{text.job(job.slot, names.customer(job.customerId))}</div>
    {/each}
    <div class="partner" class:partner-sick={day.partnerSick}>
      {(day.partnerSick ? text.partnerSick : text.partner)(names.employee(day.partnerId))}
    </div>
  {:else}
    {text.dayOff[day.reason]}
  {/if}
{/snippet}

{#if editing}
  <EditDayDialog
    employeeId={editing.employeeId}
    day={editing.day}
    onclose={() => {
      editing = null;
    }}
  />
{/if}

{#if !plan}
  <p class="empty">{text.empty}</p>
{:else}
  {#if plans.length > 1}
    <div class="tabs" role="tablist" aria-label={text.tabsLabel}>
      {#each plans as stored (stored.id)}
        <button
          role="tab"
          aria-selected={stored.id === plan.id}
          aria-controls="schedule-panel"
          class:draft={stored.status === 'draft'}
          onclick={() => {
            chosenTab = { planId: stored.id, plansKey };
          }}
        >
          {text.tab(
            formatPlanWeeks(appState.periodStart, stored.startDate, stored.endDate),
            stored.status,
          )}
        </button>
      {/each}
    </div>
  {/if}
  <section
    id="schedule-panel"
    role={plans.length > 1 ? 'tabpanel' : undefined}
    class="schedule"
    class:draft={plan.status === 'draft'}
  >
    <div class="table-scroll">
      <table>
        <caption>
          {text.caption(formatPlanWeeks(appState.periodStart, plan.startDate, plan.endDate))}
          <span
            class="chip"
            class:chip-success={plan.status === 'approved'}
            class:chip-warning={plan.status === 'draft'}
          >
            {text.status[plan.status]}
          </span>
          {#if editable}
            <span class="hint">{strings.editDialog.hint}</span>
          {/if}
        </caption>
        <thead>
          <tr>
            <th rowspan="2" scope="col">{text.employee}</th>
            {#each weeks as [weekStart, dates] (weekStart)}
              <th colspan={dates.length} scope="colgroup" class="week-start">
                {formatDemoWeek(appState.periodStart, weekStart)}
              </th>
            {/each}
          </tr>
          <tr>
            {#each workdays as date (date)}
              <th
                scope="col"
                class:week-start={date === mondayOf(date)}
                class:today={date === appState.today}
              >
                {formatShortDate(date)}
              </th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each appState.employees as employee (employee.id)}
            <tr class="contract-{employee.contractPct}">
              <th scope="row">
                {employee.name}
                <span class="contract">{formatContract(employee.contractPct)}</span>
              </th>
              {#each workdays as date (date)}
                {@const day = dayOf(employee.id, date)}
                <td
                  class:week-start={date === mondayOf(date)}
                  class:today={date === appState.today}
                  class:off={day?.kind === 'off'}
                  class:sick={day?.kind === 'off' && day.reason === 'sick'}
                >
                  {#if day && editable}
                    <button
                      class="cell-button"
                      onclick={() => {
                        editing = { employeeId: employee.id, day };
                      }}
                    >
                      {@render dayContent(day)}
                    </button>
                  {:else if day}
                    {@render dayContent(day)}
                  {/if}
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>
{/if}

<style>
  .empty {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px dashed var(--color-border);
    border-radius: 6px;
    color: var(--color-text-muted);
  }

  .tabs {
    display: flex;
    gap: 0.25rem;
    margin-top: 1rem;
  }

  .tabs button {
    padding: 0.3rem 0.8rem;
    border: 1px solid var(--color-border);
    border-bottom: none;
    border-radius: 6px 6px 0 0;
    background: var(--color-surface-subtle);
    font: inherit;
    font-size: 0.85rem;
    color: var(--color-text-muted);
    cursor: pointer;
  }

  .tabs button.draft {
    border-style: dashed;
  }

  .tabs button[aria-selected='true'] {
    background: var(--color-surface);
    color: var(--color-text);
    font-weight: 600;
  }

  .tabs + .schedule {
    margin-top: 0;
  }

  .schedule {
    margin-top: 1rem;
    border: 2px solid var(--color-success);
    border-radius: 6px;
  }

  .schedule.draft {
    border-style: dashed;
    border-color: var(--color-warning);
  }

  .table-scroll {
    overflow-x: auto;
  }

  table {
    border-collapse: collapse;
    font-size: 0.8rem;
    width: 100%;
  }

  caption {
    padding: 0.5rem;
    text-align: left;
    font-weight: 600;
    font-size: 1rem;
  }

  caption .chip {
    margin-left: var(--space-2);
    vertical-align: middle;
  }

  th,
  td {
    padding: 0.25rem 0.4rem;
    border: 1px solid var(--color-border-subtle);
    vertical-align: top;
    white-space: nowrap;
  }

  thead th {
    background: var(--color-surface-subtle);
  }

  tbody th {
    text-align: left;
    border-left: 6px solid var(--contract-colour);
  }

  .contract {
    display: block;
    font-weight: 400;
    color: var(--color-text-muted);
  }

  .week-start {
    border-left: 2px solid var(--color-border-strong);
  }

  .today {
    background: var(--color-accent-subtle);
  }

  .off {
    color: var(--color-text-muted);
    background: var(--color-surface-subtle);
  }

  .sick {
    color: var(--color-danger-text);
    background: var(--color-danger-subtle);
  }

  .hint {
    margin-left: 0.75rem;
    font-weight: 400;
    font-size: 0.85rem;
    color: var(--color-text-muted);
  }

  .cell-button {
    display: block;
    width: 100%;
    padding: 0;
    border: none;
    background: none;
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }

  .cell-button:hover,
  .cell-button:focus-visible {
    outline: 2px solid var(--color-warning);
    outline-offset: 2px;
  }

  .partner {
    color: var(--color-text-muted);
    font-style: italic;
  }

  .partner-sick {
    color: var(--color-danger-text);
    font-weight: 600;
  }
</style>
