<script lang="ts">
  import { displayNamesOf } from '../lib/displayNames';
  import { appStore } from '../lib/state/appStore.svelte';
  import { formatDate, strings } from '../lib/uiText';

  let { onclose }: { onclose: () => void } = $props();

  const text = strings.eventLog;

  let dialog: HTMLDialogElement;

  const appState = $derived(appStore.state);
  const names = $derived(displayNamesOf(appState));
  /** Newest day on top, so the latest clock step is in view; each day reads as a story. */
  const days = $derived([...Map.groupBy(appState.eventLog, (entry) => entry.at)].reverse());

  $effect(() => {
    dialog.showModal();
  });
</script>

<dialog
  bind:this={dialog}
  {onclose}
  aria-labelledby="event-log-title"
  onclick={(event) => {
    // A click on the backdrop lands on the dialog itself, not on its content.
    if (event.target === dialog) dialog.close();
  }}
>
  <div class="drawer">
    <header>
      <h2 id="event-log-title">{text.heading}</h2>
      <button
        onclick={() => {
          dialog.close();
        }}
      >
        {strings.close}
      </button>
    </header>
    {#if days.length === 0}
      <p class="empty">{text.empty}</p>
    {:else}
      <p class="order">{text.order}</p>
      {#each days as [date, entries] (date)}
        <section>
          <h3>{formatDate(date)}</h3>
          <ol>
            {#each entries as entry (entry.id)}
              <li>{text.describe(entry, names)}</li>
            {/each}
          </ol>
        </section>
      {/each}
    {/if}
  </div>
</dialog>

<style>
  /* A full-height panel sliding in from the right. */
  dialog {
    width: min(32rem, 100vw);
    max-width: none;
    height: 100vh;
    max-height: none;
    margin: 0 0 0 auto;
    padding: 0;
    border: none;
    border-left: 1px solid var(--color-border);
    box-shadow: var(--shadow-card);
    animation: slide-in 150ms ease-out;
  }

  dialog::backdrop {
    background: rgb(0 0 0 / 30%);
  }

  @keyframes slide-in {
    from {
      transform: translateX(100%);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    dialog {
      animation: none;
    }
  }

  .drawer {
    padding: 0 var(--space-5) var(--space-5);
  }

  header {
    position: sticky;
    top: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-4) 0 var(--space-2);
    background: var(--color-surface);
  }

  h2 {
    margin: 0;
    font-size: var(--font-size-lg);
  }

  .order,
  .empty {
    margin: 0 0 var(--space-3);
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);
  }

  h3 {
    margin: var(--space-4) 0 var(--space-2);
    padding-bottom: var(--space-1);
    border-bottom: 1px solid var(--color-border-subtle);
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);
  }

  ol {
    margin: 0;
    padding-left: 1.25rem;
    font-size: var(--font-size-sm);
  }

  li {
    padding: var(--space-1) 0;
  }
</style>
