<script lang="ts">
  import { orderStatuses } from '../lib/domain/orderStatus';
  import { displayNamesOf } from '../lib/displayNames';
  import { appStore } from '../lib/state/appStore.svelte';
  import { formatDate, formatShortDate, strings } from '../lib/uiText';

  const text = strings.ordersPanel;

  const appState = $derived(appStore.state);
  const orders = $derived(orderStatuses(appState));
  const names = $derived(displayNamesOf(appState));
</script>

<section class="orders-panel" aria-labelledby="orders-heading">
  <h2 id="orders-heading">{text.heading}</h2>
  {#if orders.length === 0}
    <p class="empty">{text.empty}</p>
  {:else}
    <table>
      <thead>
        <tr>
          <th scope="col">{text.customer}</th>
          <th scope="col">{text.cleaning}</th>
          <th scope="col">{text.received}</th>
          <th scope="col">{text.status}</th>
        </tr>
      </thead>
      <tbody>
        {#each orders as { order, status } (order.id)}
          <tr class="status-{status.kind}">
            <th scope="row">
              {names.customer(order.customerId)}
              {#if order.orderedAt === appState.today}
                <span class="new">{text.new}</span>
              {/if}
            </th>
            <td>{text.cleaningTime(formatDate(order.date), order.slot)}</td>
            <td>{formatShortDate(order.orderedAt)}</td>
            <td class="status">{text.statusLabel(status)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</section>

<style>
  .orders-panel {
    margin-top: 1.5rem;
  }

  .empty {
    color: #59636e;
  }

  table {
    border-collapse: collapse;
    font-size: 0.85rem;
  }

  th,
  td {
    padding: 0.3rem 0.6rem;
    border: 1px solid #d8dee4;
    text-align: left;
  }

  thead th {
    background: #f6f8fa;
  }

  .new {
    margin-left: 0.4rem;
    padding: 0 0.4rem;
    border-radius: 999px;
    background: #0969da;
    color: #ffffff;
    font-size: 0.75rem;
    font-weight: 600;
  }

  /* Statuses the office has to act on stand out. */
  .status-missing_from_draft .status,
  .status-extra_work .status {
    background: #fff8c5;
    font-weight: 600;
  }
</style>
