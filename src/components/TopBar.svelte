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
        <span class="demo-week">{formatDemoWeek(appStore.state.periodStart, today)}</span>
        {text.isoWeek(isoWeekNumber(today))}
      </span>
    </div>
    <div class="stepper" role="group" aria-label={text.label}>
      <button class="step primary" onclick={appStore.advanceOneDay}>{text.plusOneDay}</button>
      <button class="step" onclick={appStore.advanceOneWeek}>{text.plusOneWeek}</button>
    </div>
  </section>

  <div class="tools">
    <button class="ghost" onclick={appStore.resetDemo}>{text.resetDemo}</button>
    <button
      class="ghost"
      onclick={() => {
        logOpen = true;
      }}
    >
      {strings.eventLog.open(appStore.state.eventLog.length)}
    </button>
  </div>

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
  /*
   * An ink band, so the simulated date reads as the one thing that drives the demo. The
   * colours here are the inverse of the page: light text and outlines on ink.
   */
  .top-bar {
    --bar-text: #ffffff;
    --bar-text-muted: #b5c4ca;
    --bar-line: rgb(255 255 255 / 22%);
    --bar-hover: rgb(255 255 255 / 10%);

    position: sticky;
    top: 0;
    z-index: 10;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3) var(--space-6);
    padding: var(--space-3) var(--space-6);
    background: var(--color-text);
    color: var(--bar-text);
    box-shadow: var(--shadow-card);
  }

  h1 {
    margin: 0;
    font-size: var(--font-size-base);
  }

  .title p {
    margin: 0;
    font-size: var(--font-size-xs);
    color: var(--bar-text-muted);
  }

  .clock {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3) var(--space-5);
    margin-left: auto;
  }

  .today {
    display: grid;
    grid-template-columns: auto auto;
    align-items: baseline;
    column-gap: var(--space-3);
  }

  .label {
    grid-column: 1 / -1;
    font-size: var(--font-size-xs);
    color: var(--bar-text-muted);
  }

  .date {
    font-size: var(--font-size-xl);
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: -0.01em;
  }

  .week {
    font-size: var(--font-size-sm);
    color: var(--bar-text-muted);
  }

  .demo-week {
    margin-right: var(--space-1);
    color: var(--bar-text);
    font-weight: 600;
  }

  /* +1 day and +1 week are one control: two steps of the same clock. */
  .stepper {
    display: inline-flex;
    border: 1px solid var(--bar-line);
    border-radius: var(--radius);
    overflow: hidden;
  }

  .step {
    border: none;
    border-radius: 0;
    background: transparent;
    color: var(--bar-text);
  }

  .step + .step {
    border-left: 1px solid var(--bar-line);
  }

  .step.primary {
    background: var(--color-accent-subtle);
    color: var(--color-text);
  }

  .step:hover:not(:disabled),
  .ghost:hover:not(:disabled) {
    background: var(--bar-hover);
  }

  .step.primary:hover:not(:disabled) {
    background: #ffffff;
  }

  .tools {
    display: flex;
    gap: var(--space-2);
  }

  .ghost {
    border-color: var(--bar-line);
    background: transparent;
    color: var(--bar-text);
  }

  .ghost:hover:not(:disabled) {
    border-color: var(--bar-text-muted);
  }

  /* The page's focus ring is spruce, which disappears on ink. */
  .top-bar button:focus-visible {
    box-shadow: 0 0 0 3px rgb(255 255 255 / 55%);
  }

  .storage {
    flex-basis: 100%;
    margin: 0;
    color: var(--color-text);
  }

  /* On a phone the bar would cover a quarter of the screen, so it scrolls away instead. */
  @media (width < 700px) {
    .top-bar {
      position: static;
      padding: var(--space-3) var(--space-4);
    }

    .clock {
      margin-left: 0;
    }

    .date {
      font-size: var(--font-size-lg);
    }
  }
</style>
