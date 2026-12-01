<script lang="ts">
  import type { Snippet } from 'svelte';

  /**
   * One card in the To-do column: a label with a marker in the colour of its urgency, and
   * a title. The most urgent kind (danger) also gets a tinted border, so it is seen first.
   */
  let {
    tone,
    label,
    title,
    children,
  }: {
    tone: 'info' | 'warning' | 'danger';
    label: string;
    title: string;
    children: Snippet;
  } = $props();
</script>

<article class="card task tone-{tone}">
  <p class="label"><span class="marker" aria-hidden="true"></span>{label}</p>
  <h3>{title}</h3>
  {@render children()}
</article>

<style>
  .tone-info {
    --tone: var(--color-accent);
  }

  .tone-warning {
    --tone: var(--color-warning);
  }

  .tone-danger {
    --tone: var(--color-danger);

    border-color: var(--color-danger-border);
  }

  .label {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: 0;
    font-size: var(--font-size-xs);
    font-weight: 600;
    color: var(--tone);
  }

  .marker {
    width: 0.5rem;
    height: 0.5rem;
    border-radius: var(--radius-pill);
    background: var(--tone);
  }

  h3 {
    margin: var(--space-1) 0 var(--space-2);
    font-size: var(--font-size-base);
  }

  /* Card content: short paragraphs, callouts and a row of buttons. */
  .task :global(p:not(.label)) {
    margin: 0 0 var(--space-2);
    font-size: var(--font-size-sm);
  }

  .task :global(.callout) {
    margin: 0 0 var(--space-2);
    font-size: var(--font-size-sm);
  }

  .task :global(.buttons) {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-3);
  }
</style>
