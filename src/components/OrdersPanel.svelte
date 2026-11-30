<script lang="ts">
  import { canOfferExtraWork } from '../lib/domain/extraWork';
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
    <table class="data-table">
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
                <span class="chip chip-accent">{text.new}</span>
              {/if}
            </th>
            <td>{text.cleaningTime(formatDate(order.date), order.slot)}</td>
            <td>{formatShortDate(order.orderedAt)}</td>
            <td class="status">
              {#if canOfferExtraWork(appState, order.id)}
                {text.statusLabel(status)}
                <button
                  class="button-primary"
                  onclick={() => {
                    appStore.offerExtraWork(order.id);
                  }}
                >
                  {text.offerExtraWork}
                </button>
              {:else if status.kind === 'extra_work'}
                {text.extraWorkOffered}
              {:else}
                {text.statusLabel(status)}
              {/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</section>

<style>
  .orders-panel {
    margin-top: var(--space-5);
  }

  .empty {
    color: var(--color-text-muted);
  }

  th {
    text-align: left;
  }

  .status button {
    margin-left: var(--space-2);
  }

  .chip {
    margin-left: var(--space-2);
  }

  /* Statuses the office has to act on stand out. */
  .status-missing_from_draft .status,
  .status-extra_work .status {
    background: var(--color-warning-subtle);
    font-weight: 600;
  }
</style>
