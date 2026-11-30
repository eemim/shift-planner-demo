<script lang="ts">
  import { mondayOf, workdaysInRange, type IsoDate } from '../lib/domain/dates';
  import type { PlanDay } from '../lib/domain/planSummary';
  import { planOnDisplay, summarizeStoredPlan } from '../lib/domain/plans';
  import type { EmployeeId } from '../lib/domain/types';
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
  const plan = $derived(planOnDisplay(appState));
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
    <div class="partner">{text.partner(names.employee(day.partnerId))}</div>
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
  <section class="schedule" class:draft={plan.status === 'draft'}>
    <div class="table-scroll">
      <table>
        <caption>
          {text.caption(formatPlanWeeks(appState.periodStart, plan.startDate, plan.endDate))}
          <span class="badge">{text.status[plan.status]}</span>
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
    border: 1px dashed #d0d7de;
    border-radius: 6px;
    color: #59636e;
  }

  .schedule {
    margin-top: 1rem;
    border: 2px solid #1f883d;
    border-radius: 6px;
  }

  .schedule.draft {
    border-style: dashed;
    border-color: #9a6700;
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

  .badge {
    margin-left: 0.5rem;
    padding: 0.1rem 0.5rem;
    border-radius: 999px;
    font-size: 0.75rem;
    font-weight: 500;
    color: #ffffff;
    background: #1f883d;
  }

  .draft .badge {
    background: #9a6700;
  }

  th,
  td {
    padding: 0.25rem 0.4rem;
    border: 1px solid #d8dee4;
    vertical-align: top;
    white-space: nowrap;
  }

  thead th {
    background: #f6f8fa;
  }

  tbody th {
    text-align: left;
    border-left: 6px solid var(--contract-colour);
  }

  .contract {
    display: block;
    font-weight: 400;
    color: #59636e;
  }

  .week-start {
    border-left: 2px solid #8c959f;
  }

  .today {
    background: #ddf4ff;
  }

  .off {
    color: #59636e;
    background: #f6f8fa;
  }

  .sick {
    color: #82071e;
    background: #ffebe9;
  }

  .hint {
    margin-left: 0.75rem;
    font-weight: 400;
    font-size: 0.85rem;
    color: #59636e;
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
    outline: 2px solid #9a6700;
    outline-offset: 2px;
  }

  .partner {
    color: #59636e;
    font-style: italic;
  }
</style>
