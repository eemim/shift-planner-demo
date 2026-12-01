<script lang="ts">
  import { canOfferExtraWork } from '../lib/domain/extraWork';
  import { orderStatuses, type OrderWithStatus } from '../lib/domain/orderStatus';
  import { displayNamesOf } from '../lib/displayNames';
  import { appStore } from '../lib/state/appStore.svelte';
  import { formatDate, formatShortDate, strings } from '../lib/uiText';

  const text = strings.ordersPanel;

  const appState = $derived(appStore.state);
  const orders = $derived(orderStatuses(appState));
  const names = $derived(displayNamesOf(appState));

  /** An extra-work order whose offer is out (it can't be offered again while it runs). */
  function isOffered({ order, status }: OrderWithStatus): boolean {
    return status.kind === 'extra_work' && !canOfferExtraWork(appState, order.id);
  }

  /** The chip's tone: green when settled, amber when the office still has to act. */
  function toneOf(entry: OrderWithStatus): string {
    if (isOffered(entry)) return 'chip-accent';
    switch (entry.status.kind) {
      case 'pending':
        return '';
      case 'planned':
        return entry.status.planStatus === 'approved' ? 'chip-success' : 'chip-accent';
      case 'missing_from_draft':
      case 'extra_work':
        return 'chip-warning';
    }
  }
</script>

<section aria-labelledby="orders-heading">
  <h2 id="orders-heading" class="view-heading">{text.heading}</h2>
  <p class="view-description">{text.description}</p>

  {#if orders.length === 0}
    <p class="empty-state">{text.empty}</p>
  {:else}
    <div class="table-card">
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
          {#each orders as entry (entry.order.id)}
            {@const { order, status } = entry}
            <tr>
              <th scope="row">
                {names.customer(order.customerId)}
                {#if order.orderedAt === appState.today}
                  <span class="chip chip-accent">{text.new}</span>
                {/if}
              </th>
              <td>{text.cleaningTime(formatDate(order.date), order.slot)}</td>
              <td>{formatShortDate(order.orderedAt)}</td>
              <td>
                <span class="chip {toneOf(entry)}">
                  {isOffered(entry) ? text.offered.chip : text.statusChip(status)}
                </span>
                <span class="help">
                  {isOffered(entry) ? text.offered.help : text.statusHelp(status)}
                </span>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</section>

<style>
  table {
    width: 100%;
  }

  th .chip {
    margin-left: var(--space-2);
  }

  .help {
    display: block;
    margin-top: var(--space-1);
    font-size: var(--font-size-xs);
    color: var(--color-text-muted);
  }
</style>
