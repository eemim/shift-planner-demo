<script lang="ts">
  import { SLOT_TIMES } from '../lib/domain/constants';
  import type { PlanDay } from '../lib/domain/planSummary';
  import { displayNamesOf } from '../lib/displayNames';
  import { appStore } from '../lib/state/appStore.svelte';
  import { formatSlot, strings } from '../lib/uiText';

  /**
   * What one employee does on one day: the cleanings and partner, or why they are off.
   * `hue` is the pair's colour that day (pairColours.ts); without it the blocks are neutral.
   */
  let { day, hue }: { day: PlanDay; hue?: number } = $props();

  const text = strings.scheduleView;

  const names = $derived(displayNamesOf(appStore.state));
</script>

{#if day.kind === 'work'}
  <div
    class="shift {hue === undefined ? '' : `pair-${String(hue)}`}"
    class:partner-sick={day.partnerSick}
  >
    {#each day.jobs as job (job.id)}
      <div class="job" title={text.slotTime(SLOT_TIMES[job.slot].start, SLOT_TIMES[job.slot].end)}>
        <span class="slot">{formatSlot(job.slot)}</span>
        <span class="customer">{names.customer(job.customerId)}</span>
      </div>
    {/each}
  </div>
  <div class="partner" class:partner-sick-text={day.partnerSick}>
    {(day.partnerSick ? text.partnerSick : text.partner)(names.employee(day.partnerId))}
  </div>
{:else if day.reason === 'sick'}
  <div class="sick">{text.dayOff.sick}</div>
{:else}
  <div class="off">
    {text.off}
    <span class="reason">{text.dayOff[day.reason]}</span>
  </div>
{/if}

<style>
  /* A shift block: the pair's tint, with a stronger edge on the left. */
  .shift {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  /* The partner is sick and nobody covers yet: the pair is broken, so it loses its tint. */
  .shift.partner-sick {
    --pair-bg: var(--color-danger-subtle);
    --pair-edge: var(--color-danger);
  }

  .job {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
    min-width: 0;
    padding: 0.15rem 0.45rem;
    border-left: 3px solid var(--pair-edge, var(--color-border-strong));
    border-radius: 0 var(--radius-small) var(--radius-small) 0;
    background: var(--pair-bg, var(--color-surface-subtle));
  }

  .slot {
    flex: none;
    width: 1.6rem;
    font-size: var(--font-size-xs);
    font-weight: 700;
    color: var(--color-text-muted);
  }

  .customer {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 600;
  }

  .partner {
    margin-top: var(--space-1);
    font-size: var(--font-size-xs);
    color: var(--color-text-muted);
  }

  .partner-sick-text {
    color: var(--color-danger-text);
    font-weight: 600;
  }

  .off {
    color: var(--color-text-muted);
  }

  .reason {
    display: block;
    font-size: var(--font-size-xs);
  }

  .sick {
    color: var(--color-danger-text);
    font-weight: 700;
  }
</style>
