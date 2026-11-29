<script lang="ts">
  import ClockBar from './components/ClockBar.svelte';
  import DemoDataSummary from './components/DemoDataSummary.svelte';
  import SolverCheck from './components/SolverCheck.svelte';
  import { appStore } from './lib/state/appStore.svelte';
  import { strings } from './lib/uiText';
</script>

<main>
  <h1>{strings.appTitle}</h1>
  <p>{strings.appSubtitle}</p>
  {#if !appStore.storageAvailable}
    <p class="notice" role="status">{strings.storageUnavailable}</p>
  {/if}
  <ClockBar />
  <DemoDataSummary />
  <SolverCheck />
</main>

<style>
  .notice {
    padding: 0.5rem 1rem;
    border: 1px solid #d4a72c;
    border-radius: 6px;
    background: #fff8c5;
  }
</style>
