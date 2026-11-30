<script lang="ts">
  import BalancePanel from './components/BalancePanel.svelte';
  import InboxPanel from './components/InboxPanel.svelte';
  import OfferPanel from './components/OfferPanel.svelte';
  import OrdersPanel from './components/OrdersPanel.svelte';
  import PlanActions from './components/PlanActions.svelte';
  import ScheduleGrid from './components/ScheduleGrid.svelte';
  import SickCallNotice from './components/SickCallNotice.svelte';
  import TopBar from './components/TopBar.svelte';
  import { strings } from './lib/uiText';
</script>

<TopBar />
<div class="layout">
  <main>
    <ScheduleGrid />
    <BalancePanel />
    <OrdersPanel />
  </main>
  <aside aria-label={strings.sidebarLabel}>
    <SickCallNotice />
    <PlanActions />
    <OfferPanel />
    <InboxPanel />
  </aside>
</div>

<style>
  /* The schedule takes the space; the office's actions sit in a fixed-width column. */
  .layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 24rem;
    align-items: start;
  }

  main {
    min-width: 0;
    padding: var(--space-5) var(--space-6);
  }

  aside {
    min-height: calc(100vh - 5rem);
    padding: var(--space-4) var(--space-5);
    border-left: 1px solid var(--color-border);
    background: var(--color-surface-subtle);
  }

  @media (width < 1100px) {
    .layout {
      grid-template-columns: minmax(0, 1fr);
    }

    /* On a narrow screen the actions come first, so they stay in view. */
    aside {
      order: -1;
      min-height: 0;
      border-bottom: 1px solid var(--color-border);
      border-left: none;
    }
  }
</style>
