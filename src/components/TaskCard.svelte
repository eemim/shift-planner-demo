<script lang="ts">
  import type { Snippet } from 'svelte';

  /** One card in the To-do column: a coloured edge for its urgency, a label and a title. */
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
  <p class="label">{label}</p>
  <h3>{title}</h3>
  {@render children()}
</article>

<style>
  .task {
    border-left: 4px solid var(--tone);
  }

  .tone-info {
    --tone: var(--color-accent);
  }

  .tone-warning {
    --tone: var(--color-warning);
  }

  .tone-danger {
    --tone: var(--color-danger);
  }

  .label {
    margin: 0;
    font-size: var(--font-size-xs);
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--tone);
  }

  h3 {
    margin: var(--space-1) 0 var(--space-2);
    font-size: var(--font-size-base);
    line-height: 1.3;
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
