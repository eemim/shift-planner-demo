<script lang="ts">
  import { CONTRACT_PCTS, SLOT_TIMES } from '../lib/domain/constants';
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
  import { pairKey } from '../lib/domain/workerShifts';
  import { initialsOf } from '../lib/displayNames';
  import { pairHues } from '../lib/pairColours';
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

  const text = strings.scheduleView;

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
  /** Each day's pairs and their colour, keyed by `pairKey`. */
  const pairHuesByDate = $derived(
    new Map(
      weekDates.map((date) => [
        date,
        pairHues(
          appState.employees.flatMap((employee) => {
            const day = dayOf(employee.id, date);
            return day?.kind === 'work' ? [pairKey(employee.id, day.partnerId)] : [];
          }),
        ),
      ]),
    ),
  );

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

  function hueOf(employeeId: EmployeeId, day: PlanDay): number | undefined {
    if (day.kind !== 'work') return undefined;
    return pairHuesByDate.get(day.date)?.get(pairKey(employeeId, day.partnerId));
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
  <p class="empty-state">{text.empty}</p>
{:else}
  <header class="plan-header">
    <div>
      <h2 class="view-heading">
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
          ? strings.generating.solving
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
            {weeksOf(stored.startDate, stored.endDate)}
            <span class="tab-status">{text.status[stored.status]}</span>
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
        <span class="week-label">
          <strong>{formatDemoWeek(appState.periodStart, week[0])}</strong>
          {text.weekDates(
            formatShortDate(week[1][0] ?? week[0]),
            formatShortDate(week[1].at(-1) ?? week[0]),
          )}
        </span>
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
    class="table-card"
    class:draft={plan.status === 'draft'}
  >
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
              <span class="employee">
                <span class="avatar" aria-hidden="true">{initialsOf(employee.name)}</span>
                <span>
                  <span class="name">
                    {employee.name}
                    <span class="contract">{formatContract(employee.contractPct)}</span>
                  </span>
                  <span class="meta">{text.hoursThisWeek(weekHoursOf(employee.id))}</span>
                </span>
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
                    <DayCell {day} hue={hueOf(employee.id, day)} />
                  </button>
                {:else if day}
                  <DayCell {day} hue={hueOf(employee.id, day)} />
                {/if}
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </section>

  <footer class="legend">
    <span>
      {text.legend.contracts}
      {#each CONTRACT_PCTS as contract (contract)}
        <span class="contract-key contract-{contract}">{formatContract(contract)}</span>
      {/each}
    </span>
    <span>{text.legend.pairs}</span>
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

  .tab-status {
    margin-left: var(--space-1);
    font-weight: 400;
  }

  .segmented button.draft .tab-status {
    color: var(--color-warning);
  }

  .segmented button[aria-selected='true'] {
    background: var(--color-accent-subtle);
    color: var(--color-accent);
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

  .week-label {
    color: var(--color-text-muted);
  }

  .week-label strong {
    margin-right: var(--space-2);
    color: var(--color-text);
  }

  .table-card.draft {
    border: 2px dashed var(--color-warning-border);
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
    width: 11rem;
  }

  tbody th {
    position: sticky;
    left: 0;
    z-index: 1;
    background: var(--color-surface);
    font-weight: 400;
  }

  .employee {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  /* The ring is the employee's contract colour; the legend explains the colours. */
  .avatar {
    display: inline-grid;
    flex: none;
    place-items: center;
    width: 2rem;
    height: 2rem;
    border: 2px solid var(--contract-colour);
    border-radius: var(--radius-pill);
    font-size: var(--font-size-xs);
    font-weight: 700;
  }

  .name {
    display: block;
    font-weight: 600;
  }

  .contract,
  .meta {
    font-size: var(--font-size-xs);
    font-weight: 400;
    color: var(--color-text-muted);
  }

  .today {
    background: var(--color-accent-faint);
  }

  thead th.today {
    color: var(--color-accent);
    box-shadow: inset 0 -3px 0 var(--color-accent);
  }

  /* Days off are hatched, so the eye skips them and finds the work. */
  .off {
    background: repeating-linear-gradient(
      135deg,
      var(--color-surface-subtle) 0 6px,
      var(--color-surface) 6px 12px
    );
  }

  .sick {
    background: repeating-linear-gradient(
      135deg,
      var(--color-danger-subtle) 0 6px,
      var(--color-surface) 6px 12px
    );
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
    margin-left: var(--space-3);
  }

  .contract-key::before {
    content: '';
    display: inline-block;
    width: 0.6rem;
    height: 0.6rem;
    margin-right: var(--space-1);
    border: 2px solid var(--contract-colour);
    border-radius: var(--radius-pill);
  }
</style>
