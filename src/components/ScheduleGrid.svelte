<script lang="ts">
  import { SLOT_TIMES } from '../lib/domain/constants';
  import { mondayOf, workdaysInRange, type IsoDate } from '../lib/domain/dates';
  import { officeTasks } from '../lib/domain/officeTasks';
  import { planBlockEnd } from '../lib/domain/planInput';
  import type { PlanDay } from '../lib/domain/planSummary';
  import {
    canPlanNextBlock,
    draftPlan,
    nextBlockStart,
    planOnDisplay,
    storedPlans,
    summarizeStoredPlan,
  } from '../lib/domain/plans';
  import type { EmployeeId, PlanId } from '../lib/domain/types';
  import { appStore } from '../lib/state/appStore.svelte';
  import {
    formatContract,
    formatDate,
    formatDemoWeek,
    formatHours,
    formatPlanWeeks,
    formatShortDate,
    strings,
  } from '../lib/uiText';
  import DayCell from './DayCell.svelte';
  import EditDayDialog from './EditDayDialog.svelte';
  import GenerateOutcome from './GenerateOutcome.svelte';

  const text = strings.scheduleGrid;
  const CONTRACTS = [100, 80, 60] as const;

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

  const weeks = $derived(
    plan ? [...Map.groupBy(workdaysInRange(plan.startDate, plan.endDate), mondayOf)] : [],
  );
  /**
   * The week the office picked, remembered for one plan and one simulated day. When the
   * clock moves the grid jumps to the week of the new today, so the demo follows the clock.
   */
  let chosenWeek = $state.raw<{ planId: PlanId; today: IsoDate; weekStart: IsoDate } | null>(null);
  const weekIndex = $derived.by(() => {
    const stillChosen = chosenWeek?.planId === plan?.id && chosenWeek?.today === appState.today;
    const shown = (stillChosen ? chosenWeek?.weekStart : undefined) ?? mondayOf(appState.today);
    return Math.max(
      0,
      weeks.findIndex(([weekStart]) => weekStart === shown),
    );
  });
  const week = $derived(weeks[weekIndex]);
  const weekDates = $derived(week?.[1] ?? []);

  const summaries = $derived(plan ? summarizeStoredPlan(appState, plan) : []);
  const summaryByEmployee = $derived(
    new Map(
      summaries.map((summary) => [
        summary.employeeId,
        {
          days: new Map(summary.days.map((day) => [day.date, day])),
          hours: new Map(summary.weeks.map((planWeek) => [planWeek.weekStart, planWeek.hours])),
        },
      ]),
    ),
  );
  const editable = $derived(plan?.status === 'draft');

  /** Generating ahead of the reminder; once the reminder is due, the To-do card asks. */
  const nextStart = $derived(nextBlockStart(appState));
  const canGenerateEarly = $derived(
    !draftPlan(appState) &&
      canPlanNextBlock(appState) &&
      !officeTasks(appState).some((task) => task.kind === 'plan_next_block'),
  );
  const periodPlanned = $derived(
    plans.length > 0 && !draftPlan(appState) && !canPlanNextBlock(appState),
  );

  let editing = $state.raw<{ employeeId: EmployeeId; day: PlanDay } | null>(null);

  function dayOf(employeeId: EmployeeId, date: IsoDate): PlanDay | undefined {
    return summaryByEmployee.get(employeeId)?.days.get(date);
  }

  function weekHoursOf(employeeId: EmployeeId): string {
    const weekStart = week?.[0];
    const hours = weekStart ? summaryByEmployee.get(employeeId)?.hours.get(weekStart) : 0;
    return formatHours(hours ?? 0);
  }

  function showWeek(index: number): void {
    const weekStart = weeks[index]?.[0];
    if (plan && weekStart) {
      chosenWeek = { planId: plan.id, today: appState.today, weekStart };
    }
  }

  function weeksOf(startDate: IsoDate, endDate: IsoDate): string {
    return formatPlanWeeks(appState.periodStart, startDate, endDate);
  }
</script>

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
  <header class="plan-header">
    <div>
      <h2>
        {weeksOf(plan.startDate, plan.endDate)}
        <span
          class="chip"
          class:chip-success={plan.status === 'approved'}
          class:chip-warning={plan.status === 'draft'}
        >
          {text.status[plan.status]}
        </span>
      </h2>
      <p class="plan-info">
        {plan.status === 'approved'
          ? text.approvedInfo(formatDate(plan.approvedAt))
          : text.draftInfo(plan.version, formatDate(plan.createdAt))}
      </p>
    </div>
    {#if canGenerateEarly}
      <button
        onclick={() => {
          void appStore.generateSchedule();
        }}
        disabled={appStore.solving}
      >
        {appStore.solving
          ? strings.planCard.solving
          : text.generateEarly(weeksOf(nextStart, planBlockEnd(nextStart)))}
      </button>
    {/if}
  </header>

  {#if canGenerateEarly}
    <GenerateOutcome />
  {/if}
  {#if periodPlanned}
    <p class="plan-info">{text.periodPlanned}</p>
  {/if}

  <div class="controls">
    {#if plans.length > 1}
      <div class="segmented" role="tablist" aria-label={text.tabsLabel}>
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
            {text.tab(weeksOf(stored.startDate, stored.endDate), stored.status)}
          </button>
        {/each}
      </div>
    {/if}
    {#if week}
      <nav class="week-nav" aria-label={text.weekNavLabel}>
        <button
          aria-label={text.previousWeek}
          disabled={weekIndex === 0}
          onclick={() => {
            showWeek(weekIndex - 1);
          }}
        >
          ◀
        </button>
        <strong>
          {text.week(
            formatDemoWeek(appState.periodStart, week[0]),
            formatShortDate(week[1][0] ?? week[0]),
            formatShortDate(week[1].at(-1) ?? week[0]),
          )}
        </strong>
        <button
          aria-label={text.nextWeek}
          disabled={weekIndex === weeks.length - 1}
          onclick={() => {
            showWeek(weekIndex + 1);
          }}
        >
          ▶
        </button>
      </nav>
    {/if}
  </div>

  <section
    id="schedule-panel"
    role={plans.length > 1 ? 'tabpanel' : undefined}
    class="schedule"
    class:draft={plan.status === 'draft'}
  >
    <div class="table-scroll">
      <table>
        <thead>
          <tr>
            <th scope="col" class="employee-column">{text.employee}</th>
            {#each weekDates as date (date)}
              <th scope="col" class:today={date === appState.today}>
                {formatShortDate(date)}
                {#if date === appState.today}
                  <span class="chip chip-accent">{text.today}</span>
                {/if}
              </th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each appState.employees as employee (employee.id)}
            <tr class="contract-{employee.contractPct}">
              <th scope="row" class="employee-column">
                <span class="name">{employee.name}</span>
                <span class="meta">
                  {formatContract(employee.contractPct)} · {text.hoursThisWeek(
                    weekHoursOf(employee.id),
                  )}
                </span>
              </th>
              {#each weekDates as date (date)}
                {@const day = dayOf(employee.id, date)}
                <td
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
                      <DayCell {day} />
                    </button>
                  {:else if day}
                    <DayCell {day} />
                  {/if}
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <footer class="legend">
    <span>
      {text.legend.contracts}
      {#each CONTRACTS as contract (contract)}
        <span class="contract-key contract-{contract}">{formatContract(contract)}</span>
      {/each}
    </span>
    <span>
      {text.legend.slots(
        text.slotTime(SLOT_TIMES.AM.start, SLOT_TIMES.AM.end),
        text.slotTime(SLOT_TIMES.PM.start, SLOT_TIMES.PM.end),
      )}
    </span>
    <span>{text.legend.offDays}</span>
  </footer>
{/if}

<style>
  .empty {
    margin: 0;
    padding: var(--space-6);
    border: 2px dashed var(--color-border);
    border-radius: var(--radius);
    text-align: center;
    color: var(--color-text-muted);
  }

  .plan-header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-3);
  }

  h2 {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: 0;
    font-size: var(--font-size-xl);
  }

  .plan-info {
    margin: var(--space-1) 0 0;
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);
  }

  .plan-header + :global(.callout) {
    margin-top: var(--space-3);
  }

  .controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin: var(--space-4) 0 var(--space-3);
  }

  .segmented {
    display: inline-flex;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-small);
    overflow: hidden;
  }

  .segmented button {
    border: none;
    border-radius: 0;
    background: var(--color-surface);
    color: var(--color-text-muted);
  }

  .segmented button + button {
    border-left: 1px solid var(--color-border);
  }

  .segmented button.draft {
    font-style: italic;
  }

  .segmented button[aria-selected='true'] {
    background: var(--color-accent-subtle);
    color: var(--color-accent);
    font-weight: 600;
  }

  .week-nav {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    margin-left: auto;
  }

  .week-nav button {
    padding: 0.25rem 0.6rem;
  }

  .schedule {
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    background: var(--color-surface);
    box-shadow: var(--shadow-card);
    overflow: hidden;
  }

  .schedule.draft {
    border: 2px dashed var(--color-warning-border);
  }

  .table-scroll {
    overflow-x: auto;
  }

  table {
    width: 100%;
    min-width: 48rem;
    border-collapse: collapse;
    table-layout: fixed;
    font-size: var(--font-size-sm);
  }

  th,
  td {
    padding: var(--space-2) var(--space-3);
    border-bottom: 1px solid var(--color-border-subtle);
    vertical-align: top;
    text-align: left;
  }

  td + td,
  th + td,
  thead th + th {
    border-left: 1px solid var(--color-border-subtle);
  }

  thead th {
    background: var(--color-surface-subtle);
    font-weight: 600;
    white-space: nowrap;
  }

  thead th .chip {
    margin-left: var(--space-1);
  }

  .employee-column {
    width: 10rem;
  }

  tbody th {
    position: sticky;
    left: 0;
    z-index: 1;
    border-left: 5px solid var(--contract-colour);
    background: var(--color-surface);
    font-weight: 400;
  }

  .name {
    display: block;
    font-weight: 600;
  }

  .meta {
    font-size: var(--font-size-xs);
    color: var(--color-text-muted);
  }

  .today {
    background: var(--color-accent-subtle);
  }

  thead th.today {
    color: var(--color-accent);
  }

  .off {
    background: var(--color-surface-subtle);
  }

  .sick {
    background: var(--color-danger-subtle);
  }

  .cell-button {
    display: block;
    width: calc(100% + 2 * var(--space-1));
    padding: var(--space-1);
    margin: calc(-1 * var(--space-1));
    border: 1px solid transparent;
    background: none;
    font-weight: inherit;
    font-size: inherit;
    text-align: left;
  }

  .cell-button:hover:not(:disabled) {
    border-color: var(--color-warning-border);
    background: var(--color-warning-subtle);
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-5);
    margin-top: var(--space-3);
    font-size: var(--font-size-xs);
    color: var(--color-text-muted);
  }

  .contract-key {
    margin-left: var(--space-2);
    padding-left: var(--space-1);
    border-left: 5px solid var(--contract-colour);
  }
</style>
