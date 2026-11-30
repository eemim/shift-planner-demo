<script lang="ts">
  import { appStore } from '../lib/state/appStore.svelte';
  import { strings } from '../lib/uiText';

  /** The result of the last "Generate", from the store; nothing before the first one. */
  const text = strings.planCard;

  const outcome = $derived(appStore.generateOutcome);
</script>

{#if outcome}
  <div
    class="callout"
    class:callout-success={outcome.kind === 'planned'}
    class:callout-danger={outcome.kind !== 'planned'}
    role="status"
  >
    {#if outcome.kind === 'planned'}
      {outcome.provenOptimal ? text.outcome.planned : text.outcome.plannedNotProven}
    {:else if outcome.kind === 'infeasible'}
      {text.outcome.infeasible}
      <ul>
        {#each outcome.reasons as reason, index (index)}
          <li>{text.infeasibilityReason(reason)}</li>
        {/each}
      </ul>
    {:else if outcome.kind === 'invalid'}
      {text.outcome.invalid}
    {:else if outcome.kind === 'failed'}
      {text.outcome.failed(outcome.reason)}
    {:else}
      {text.outcome.outdated}
    {/if}
  </div>
{/if}

<style>
  ul {
    margin: var(--space-1) 0 0;
    padding-left: 1.25rem;
  }
</style>
