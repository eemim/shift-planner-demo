<script lang="ts">
  import BalancePanel from './components/BalancePanel.svelte';
  import OrdersPanel from './components/OrdersPanel.svelte';
  import ScheduleView from './components/ScheduleView.svelte';
  import TodoPanel from './components/TodoPanel.svelte';
  import TopBar from './components/TopBar.svelte';
  import { strings } from './lib/uiText';

  const VIEWS = ['schedule', 'balances', 'orders'] as const;
  type View = (typeof VIEWS)[number];

  const text = strings.views;

  let view = $state<View>('schedule');
</script>

<TopBar />
<div class="layout">
  <main>
    <div class="view-tabs" role="tablist" aria-label={text.label}>
      {#each VIEWS as candidate (candidate)}
        <button
          role="tab"
          id="tab-{candidate}"
          aria-selected={view === candidate}
          aria-controls="view-panel"
          onclick={() => {
            view = candidate;
          }}
        >
          {text[candidate]}
        </button>
      {/each}
    </div>
    <div id="view-panel" role="tabpanel" aria-labelledby="tab-{view}">
      {#if view === 'schedule'}
        <ScheduleView />
      {:else if view === 'balances'}
        <BalancePanel />
      {:else}
        <OrdersPanel />
      {/if}
    </div>
  </main>
  <aside aria-label={strings.todo.heading}>
    <TodoPanel />
  </aside>
</div>

<style>
  /* The schedule takes the space; the office's actions sit in a fixed-width column. */
  .layout {
    display: grid;
    flex: 1;
    grid-template-columns: minmax(0, 1fr) 24rem;
  }

  main {
    min-width: 0;
    padding: var(--space-4) var(--space-6) var(--space-6);
  }

  .view-tabs {
    display: flex;
    gap: var(--space-1);
    margin-bottom: var(--space-5);
    border-bottom: 1px solid var(--color-border);
  }

  .view-tabs button {
    margin-bottom: -1px;
    padding: var(--space-2) var(--space-4);
    border: none;
    border-bottom: 3px solid transparent;
    border-radius: 0;
    background: none;
    color: var(--color-text-muted);
    font-size: var(--font-size-base);
  }

  .view-tabs button:hover:not(:disabled) {
    color: var(--color-text);
  }

  .view-tabs button[aria-selected='true'] {
    border-bottom-color: var(--color-accent);
    color: var(--color-text);
    font-weight: 600;
  }

  /* The column stretches with the page, so its white background never stops short. */
  aside {
    padding: var(--space-4) var(--space-5);
    border-left: 1px solid var(--color-border);
    background: var(--color-surface);
  }

  @media (width < 700px) {
    main,
    aside {
      padding-right: var(--space-4);
      padding-left: var(--space-4);
    }
  }

  @media (width < 1100px) {
    .layout {
      grid-template-columns: minmax(0, 1fr);
    }

    /* On a narrow screen the actions come first, so they stay in view. */
    aside {
      order: -1;
      border-bottom: 1px solid var(--color-border);
      border-left: none;
    }
  }
</style>
