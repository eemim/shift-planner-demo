<script lang="ts">
  import BalancePanel from './components/BalancePanel.svelte';
  import ClockBar from './components/ClockBar.svelte';
  import EventLog from './components/EventLog.svelte';
  import InboxPanel from './components/InboxPanel.svelte';
  import OfferPanel from './components/OfferPanel.svelte';
  import OrdersPanel from './components/OrdersPanel.svelte';
  import PlanActions from './components/PlanActions.svelte';
  import ScheduleGrid from './components/ScheduleGrid.svelte';
  import SickCallNotice from './components/SickCallNotice.svelte';
  import { appStore } from './lib/state/appStore.svelte';
  import { strings } from './lib/uiText';
</script>

<main>
  <h1>{strings.appTitle}</h1>
  <p>{strings.appSubtitle}</p>
  {#if !appStore.storageAvailable}
    <p class="callout callout-warning" role="status">{strings.storageUnavailable}</p>
  {/if}
  <ClockBar />
  <SickCallNotice />
  <PlanActions />
  <OrdersPanel />
  <OfferPanel />
  <InboxPanel />
  <ScheduleGrid />
  <BalancePanel />
  <EventLog />
</main>
