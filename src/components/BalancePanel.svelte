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

  const text = strings.balancePanel;

  const appState = $derived(appStore.state);
  const balances = $derived(currentBalances(appState));
  const employeesById = $derived(
    new Map(appState.employees.map((employee) => [employee.id, employee])),
  );
  const periodWeeks = $derived(balances[0]?.weeks.map((week) => week.weekStart) ?? []);
  const currentWeek = $derived(mondayOf(appState.today));
</script>

<section class="balance-panel" aria-labelledby="balance-heading">
  <h2 id="balance-heading">{text.heading}</h2>
  <p class="description">{text.description}</p>
  <div class="table-scroll">
    <table class="data-table">
      <thead>
        <tr>
          <th scope="col">{text.employee}</th>
          <th scope="col">{text.contract}</th>
          {#each periodWeeks as weekStart (weekStart)}
            <th scope="col" class:current={weekStart === currentWeek}>
              {formatDemoWeek(appState.periodStart, weekStart)}
              <span class="sub">
                {weekStart === currentWeek ? text.thisWeek : formatShortDate(weekStart)}
              </span>
            </th>
          {/each}
          <th scope="col">{text.period}</th>
          <th scope="col">{text.balanceToDate}</th>
          <th scope="col">{text.projectedBalance}</th>
        </tr>
      </thead>
      <tbody>
        {#each balances as balance (balance.employeeId)}
          {@const employee = employeesById.get(balance.employeeId)}
          <tr class="contract-{employee?.contractPct}">
            <th scope="row">{employee?.name ?? balance.employeeId}</th>
            <td>{employee ? formatContract(employee.contractPct) : ''}</td>
            {#each balance.weeks as week (week.weekStart)}
              <td class="number" class:current={week.weekStart === currentWeek}>
                {text.plannedOfTarget(formatHours(week.hours), formatHours(week.targetHours))}
              </td>
            {/each}
            <td class="number">
              {text.plannedOfTarget(
                formatHours(balance.projectedHours),
                formatHours(balance.periodTargetHours),
              )}
            </td>
            <td class="number" class:negative={balance.balanceToDate < 0}>
              {formatBalance(balance.balanceToDate)}
            </td>
            <td class="number" class:negative={balance.projectedBalance < 0}>
              {formatBalance(balance.projectedBalance)}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</section>

<style>
  .balance-panel {
    margin-top: 1.5rem;
  }

  .description {
    margin-top: 0;
    color: var(--color-text-muted);
  }

  .table-scroll {
    overflow-x: auto;
  }

  th,
  td {
    white-space: nowrap;
  }

  thead th {
    vertical-align: bottom;
  }

  tbody th {
    text-align: left;
    border-left: 6px solid var(--contract-colour);
  }

  .sub {
    display: block;
    font-weight: 400;
    color: var(--color-text-muted);
  }

  .number {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  .current {
    background: var(--color-accent-subtle);
  }

  .negative {
    color: var(--color-danger-text);
    background: var(--color-danger-subtle);
    font-weight: 600;
  }
</style>
