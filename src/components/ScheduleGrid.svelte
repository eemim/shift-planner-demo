<script lang="ts">
  import { mondayOf, weekNumberInPeriod, workdaysInRange, type IsoDate } from '../lib/domain/dates';
  import type { PlanDay } from '../lib/domain/planSummary';
  import { planOnDisplay, summarizeStoredPlan } from '../lib/domain/plans';
  import type { EmployeeId } from '../lib/domain/types';
  import { appStore } from '../lib/state/appStore.svelte';
  import { formatPlanWeeks, formatShortDate, strings } from '../lib/uiText';

  const text = strings.scheduleGrid;

  const state = $derived(appStore.state);
  const plan = $derived(planOnDisplay(state));
  const workdays = $derived(plan ? workdaysInRange(plan.startDate, plan.endDate) : []);
  const weeks = $derived([...Map.groupBy(workdays, (date) => mondayOf(date))]);
  const daysByEmployee = $derived(
    new Map(
      (plan ? summarizeStoredPlan(state, plan) : []).map((summary) => [
        summary.employeeId,
        new Map(summary.days.map((day) => [day.date, day])),
      ]),
    ),
  );
  const customerNames = $derived(
    new Map(state.customers.map((customer) => [customer.id, customer.name])),
  );
  const employeeNames = $derived(
    new Map(state.employees.map((employee) => [employee.id, employee.name])),
  );

  function dayOf(employeeId: EmployeeId, date: IsoDate): PlanDay | undefined {
    return daysByEmployee.get(employeeId)?.get(date);
  }
</script>

{#if !plan}
  <p class="empty">{text.empty}</p>
{:else}
  <section class="schedule" class:draft={plan.status === 'draft'}>
    <div class="table-scroll">
      <table>
        <caption>
          {text.caption(formatPlanWeeks(state.periodStart, plan.startDate, plan.endDate))}
          <span class="badge">{text.status[plan.status]}</span>
        </caption>
        <thead>
          <tr>
            <th rowspan="2" scope="col">{text.employee}</th>
            {#each weeks as [weekStart, dates] (weekStart)}
              <th colspan={dates.length} scope="colgroup" class="week-start">
                {text.week(weekNumberInPeriod(state.periodStart, weekStart))}
              </th>
            {/each}
          </tr>
          <tr>
            {#each workdays as date (date)}
              <th
                scope="col"
                class:week-start={date === mondayOf(date)}
                class:today={date === state.today}
              >
                {formatShortDate(date)}
              </th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each state.employees as employee (employee.id)}
            <tr class="contract-{employee.contractPct}">
              <th scope="row">
                {employee.name}
                <span class="contract">{text.contract(employee.contractPct)}</span>
              </th>
              {#each workdays as date (date)}
                {@const day = dayOf(employee.id, date)}
                <td
                  class:week-start={date === mondayOf(date)}
                  class:today={date === state.today}
                  class:off={day?.kind === 'off'}
                  class:sick={day?.kind === 'off' && day.reason === 'sick'}
                >
                  {#if day?.kind === 'work'}
                    {#each day.jobs as job (job.id)}
                      <div>
                        {text.job(job.slot, customerNames.get(job.customerId) ?? job.customerId)}
                      </div>
                    {/each}
                    <div class="partner">
                      {text.partner(employeeNames.get(day.partnerId) ?? day.partnerId)}
                    </div>
                  {:else if day}
                    {text.dayOff[day.reason]}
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
    border-left-width: 6px;
  }

  .contract {
    display: block;
    font-weight: 400;
    color: #59636e;
  }

  .contract-100 th {
    border-left-color: #0969da;
  }

  .contract-80 th {
    border-left-color: #8250df;
  }

  .contract-60 th {
    border-left-color: #bf8700;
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

  .partner {
    color: #59636e;
    font-style: italic;
  }
</style>
