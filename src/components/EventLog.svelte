<script lang="ts">
  import { displayNamesOf } from '../lib/displayNames';
  import { appStore } from '../lib/state/appStore.svelte';
  import { formatShortDate, strings } from '../lib/uiText';

  const text = strings.eventLog;

  const appState = $derived(appStore.state);
  const names = $derived(displayNamesOf(appState));
  const entries = $derived(appState.eventLog);
</script>

<details class="event-log">
  <summary>{text.heading(entries.length)}</summary>
  {#if entries.length === 0}
    <p class="empty">{text.empty}</p>
  {:else}
    <ol>
      {#each entries as entry (entry.id)}
        <li>
          <span class="date">{formatShortDate(entry.at)}</span>
          {text.describe(entry, names)}
        </li>
      {/each}
    </ol>
  {/if}
</details>

<style>
  .event-log {
    margin-top: 1.5rem;
    padding: 0.5rem 1rem;
    border: 1px solid var(--color-border);
    border-radius: 6px;
    background: var(--color-surface-subtle);
  }

  summary {
    cursor: pointer;
    font-weight: 600;
  }

  ol {
    margin: 0.5rem 0;
    padding-left: 0;
    list-style: none;
    font-size: 0.9rem;
  }

  li {
    padding: 0.15rem 0;
  }

  .empty,
  .date {
    color: var(--color-text-muted);
  }

  .date {
    display: inline-block;
    min-width: 6.5rem;
  }
</style>
