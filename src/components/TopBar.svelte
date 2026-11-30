<script lang="ts">
  import { isoWeekNumber } from '../lib/domain/dates';
  import { appStore } from '../lib/state/appStore.svelte';
  import { formatDate, formatDemoWeek, strings } from '../lib/uiText';
  import EventLog from './EventLog.svelte';

  const text = strings.clock;

  const today = $derived(appStore.state.today);

  let logOpen = $state(false);
</script>

<header class="top-bar">
  <div class="title">
    <h1>{strings.appTitle}</h1>
    <p>{strings.appSubtitle}</p>
  </div>

  <section class="clock" aria-label={text.label}>
    <div class="today">
      <span class="label">{text.label}</span>
      <strong class="date">{formatDate(today)}</strong>
      <span class="week">
        <span class="chip chip-accent">{formatDemoWeek(appStore.state.periodStart, today)}</span>
        {text.isoWeek(isoWeekNumber(today))}
      </span>
    </div>
    <div class="actions">
      <button class="button-primary" onclick={appStore.advanceOneDay}>{text.plusOneDay}</button>
      <button onclick={appStore.advanceOneWeek}>{text.plusOneWeek}</button>
      <button class="reset" onclick={appStore.resetDemo}>{text.resetDemo}</button>
      <button
        class="log"
        onclick={() => {
          logOpen = true;
        }}
      >
        {strings.eventLog.open(appStore.state.eventLog.length)}
      </button>
    </div>
  </section>

  {#if !appStore.storageAvailable}
    <p class="callout callout-warning storage" role="status">{strings.storageUnavailable}</p>
  {/if}
</header>

{#if logOpen}
  <EventLog
    onclose={() => {
      logOpen = false;
    }}
  />
{/if}

<style>
  .top-bar {
    position: sticky;
    top: 0;
    z-index: 10;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3) var(--space-6);
    padding: var(--space-3) var(--space-6);
    border-bottom: 1px solid var(--color-border);
    background: var(--color-surface);
    box-shadow: var(--shadow-card);
  }

  h1 {
    margin: 0;
    font-size: var(--font-size-lg);
  }

  .title p {
    margin: 0;
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);
  }

  .clock {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3) var(--space-5);
  }

  .today {
    display: grid;
    grid-template-columns: auto auto;
    align-items: center;
    column-gap: var(--space-3);
  }

  .label {
    grid-column: 1 / -1;
    font-size: var(--font-size-xs);
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--color-text-muted);
  }

  .date {
    font-size: var(--font-size-xl);
    line-height: 1.2;
  }

  .week {
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);
  }

  .actions {
    display: flex;
    gap: var(--space-2);
  }

  .reset,
  .log {
    margin-left: var(--space-4);
  }

  .storage {
    flex-basis: 100%;
    margin: 0;
  }
</style>
