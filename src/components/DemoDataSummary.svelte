<!-- Temporary overview of the seed and the clock; the schedule grid replaces it in milestone 5. -->
<script lang="ts">
  import { addDays, mondayOf } from '../lib/domain/dates';
  import { generateJobs } from '../lib/domain/jobs';
  import type { CustomerId } from '../lib/domain/types';
  import { appStore } from '../lib/state/appStore.svelte';
  import { formatDate, strings } from '../lib/uiText';

  const text = strings.demoData;

  const state = $derived(appStore.state);
  const cleaningsThisWeek = $derived.by(() => {
    const monday = mondayOf(state.today);
    return generateJobs(state.customers, state.orders, monday, addDays(monday, 6)).length;
  });

  function customerName(customerId: CustomerId): string {
    return state.customers.find((customer) => customer.id === customerId)?.name ?? customerId;
  }
</script>

<section>
  <h2>{text.heading}</h2>
  <dl>
    <dt>{text.employees}</dt>
    <dd>{state.employees.length}</dd>
    <dt>{text.customers}</dt>
    <dd>{state.customers.length}</dd>
    <dt>{text.cleaningsThisWeek}</dt>
    <dd>{cleaningsThisWeek}</dd>
  </dl>

  <h3>{text.pendingOrders}</h3>
  {#if state.orders.length === 0}
    <p>{text.noPendingOrders}</p>
  {:else}
    <ul>
      {#each state.orders as order (order.id)}
        <li>
          {text.order(
            customerName(order.customerId),
            formatDate(order.date),
            order.slot,
            formatDate(order.orderedAt),
          )}
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  dl {
    display: grid;
    grid-template-columns: max-content auto;
    gap: 0.25rem 1rem;
  }

  dt {
    font-weight: 600;
  }

  dd {
    margin: 0;
  }
</style>
