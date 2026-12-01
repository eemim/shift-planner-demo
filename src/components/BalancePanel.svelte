<script lang="ts">
  import { mondayOf } from '../lib/domain/dates';
  import { currentBalances } from '../lib/domain/plans';
  import { appStore } from '../lib/state/appStore.svelte';
  import {
    formatBalance,
    formatContract,
    formatDemoWeek,
    formatHours,
    formatShortDate,
    strings,
  } from '../lib/uiText';
  import Avatar from './Avatar.svelte';

  const text = strings.balancePanel;
  /** The bar's half-width in hours, at least; a larger balance widens the scale. */
  const MIN_BAR_SCALE_HOURS = 8;

  const appState = $derived(appStore.state);
  const balances = $derived(currentBalances(appState));
  const employeesById = $derived(
    new Map(appState.employees.map((employee) => [employee.id, employee])),
  );
  const periodWeeks = $derived(balances[0]?.weeks.map((week) => week.weekStart) ?? []);
  const currentWeek = $derived(mondayOf(appState.today));
  const barScale = $derived(
    Math.max(MIN_BAR_SCALE_HOURS, ...balances.map((balance) => Math.abs(balance.projectedBalance))),
  );

  /** The bar's share of its half of the track, in percent. */
  function barWidth(hours: number): number {
    return (Math.abs(hours) / barScale) * 50;
  }
</script>

<section aria-labelledby="balance-heading">
  <h2 id="balance-heading" class="view-heading">{text.heading}</h2>
  <p class="view-description">{text.description}</p>

  <div class="table-card">
    <table class="data-table">
      <thead>
        <tr>
          <th scope="col">{text.employee}</th>
          {#each periodWeeks as weekStart (weekStart)}
            <th scope="col" class="number" class:current={weekStart === currentWeek}>
              {formatDemoWeek(appState.periodStart, weekStart)}
              <span class="sub">
                {weekStart === currentWeek ? text.thisWeek : formatShortDate(weekStart)}
              </span>
            </th>
          {/each}
          <th scope="col" class="number period">{text.period}</th>
          <th scope="col" class="number">{text.balanceToDate}</th>
          <th scope="col">{text.projectedBalance}</th>
        </tr>
      </thead>
      <tbody>
        {#each balances as balance (balance.employeeId)}
          {@const employee = employeesById.get(balance.employeeId)}
          <tr>
            <th scope="row">
              <span class="employee">
                {#if employee}
                  <Avatar {employee} small />
                {/if}
                <span>
                  <span class="name">{employee?.name ?? balance.employeeId}</span>
                  <span class="sub">{employee ? formatContract(employee.contractPct) : ''}</span>
                </span>
              </span>
            </th>
            {#each balance.weeks as week (week.weekStart)}
              <td class="number" class:current={week.weekStart === currentWeek}>
                <strong>{formatHours(week.hours)}</strong>
                <span class="target">{text.ofTarget(formatHours(week.targetHours))}</span>
              </td>
            {/each}
            <td class="number period">
              <strong>{formatHours(balance.projectedHours)}</strong>
              <span class="target">{text.ofTarget(formatHours(balance.periodTargetHours))}</span>
            </td>
            <td class="number" class:negative={balance.balanceToDate < 0}>
              {formatBalance(balance.balanceToDate)}
            </td>
            <td>
              <div class="projected">
                <span class="number" class:negative={balance.projectedBalance < 0}>
                  {formatBalance(balance.projectedBalance)}
                </span>
                <span class="track" aria-hidden="true">
                  <span
                    class="bar"
                    class:behind={balance.projectedBalance < 0}
                    style:width="{barWidth(balance.projectedBalance)}%"
                  ></span>
                </span>
              </div>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <ul class="legend">
    <li>{text.legend.toDate}</li>
    <li>{text.legend.projected}</li>
  </ul>
</section>

<style>
  table {
    width: 100%;
  }

  th,
  td {
    white-space: nowrap;
  }

  /* Headings may wrap, so a long one like "Projected at period end" doesn't widen the table. */
  thead th {
    vertical-align: bottom;
    white-space: normal;
  }

  thead .sub {
    white-space: nowrap;
  }

  .employee {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .name {
    display: block;
    font-weight: 600;
  }

  .sub {
    display: block;
    font-size: var(--font-size-xs);
    font-weight: 400;
    color: var(--color-text-muted);
  }

  .number {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  .target {
    color: var(--color-text-muted);
  }

  .current {
    background: var(--color-accent-subtle);
  }

  .period {
    border-left: 2px solid var(--color-border);
  }

  .negative {
    color: var(--color-danger-text);
    font-weight: 700;
  }

  .projected {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  .projected .number {
    min-width: 2.5rem;
  }

  /* A track centred on 0: behind target grows left in red, ahead grows right in green. */
  .track {
    position: relative;
    width: 6.5rem;
    height: 0.6rem;
    border-radius: var(--radius-pill);
    background: var(--color-surface-subtle);
    box-shadow: inset 0 0 0 1px var(--color-border-subtle);
  }

  .track::after {
    content: '';
    position: absolute;
    top: -0.15rem;
    bottom: -0.15rem;
    left: 50%;
    width: 1px;
    background: var(--color-border-strong);
  }

  .bar {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    border-radius: var(--radius-pill);
    background: var(--color-success);
  }

  .bar.behind {
    right: 50%;
    left: auto;
    background: var(--color-danger);
  }

  .legend {
    margin: var(--space-3) 0 0;
    padding-left: 1.25rem;
    font-size: var(--font-size-xs);
    color: var(--color-text-muted);
  }
</style>
