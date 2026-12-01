<script lang="ts">
  import { SLOT_TIMES } from '../lib/domain/constants';
  import type { PlanDay } from '../lib/domain/planSummary';
  import { displayNamesOf } from '../lib/displayNames';
  import { appStore } from '../lib/state/appStore.svelte';
  import { strings } from '../lib/uiText';

  /** What one employee does on one day: the cleanings and partner, or why they are off. */
  let { day }: { day: PlanDay } = $props();

  const text = strings.scheduleView;

  const names = $derived(displayNamesOf(appStore.state));
</script>

{#if day.kind === 'work'}
  {#each day.jobs as job (job.id)}
    <div class="job" title={text.slotTime(SLOT_TIMES[job.slot].start, SLOT_TIMES[job.slot].end)}>
      <span class="slot">{job.slot}</span>
      <span class="customer">{names.customer(job.customerId)}</span>
    </div>
  {/each}
  <div class="partner" class:partner-sick={day.partnerSick}>
    {(day.partnerSick ? text.partnerSick : text.partner)(names.employee(day.partnerId))}
  </div>
{:else if day.reason === 'sick'}
  <div class="sick">{text.dayOff.sick}</div>
{:else}
  <div class="off">{text.off} <span class="reason">· {text.dayOff[day.reason]}</span></div>
{/if}

<style>
  .job {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
    min-width: 0;
  }

  .slot {
    flex: none;
    width: 1.9rem;
    padding: 0 0.2rem;
    border-radius: var(--radius-small);
    background: var(--color-accent-subtle);
    color: var(--color-accent);
    font-size: var(--font-size-xs);
    font-weight: 700;
    text-align: center;
  }

  .customer {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 500;
  }

  .partner {
    margin-top: var(--space-1);
    font-size: var(--font-size-xs);
    color: var(--color-text-muted);
  }

  .partner-sick {
    color: var(--color-danger-text);
    font-weight: 600;
  }

  .off {
    color: var(--color-text-muted);
  }

  .reason {
    font-size: var(--font-size-xs);
  }

  .sick {
    color: var(--color-danger-text);
    font-weight: 700;
  }
</style>
