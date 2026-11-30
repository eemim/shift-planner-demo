<script lang="ts">
  import { isoWeekNumber, weekNumberInPeriod } from '../lib/domain/dates';
  import { appStore } from '../lib/state/appStore.svelte';
  import { formatDate, strings } from '../lib/uiText';

  const text = strings.clock;

  const today = $derived(appStore.state.today);
  const demoWeek = $derived(weekNumberInPeriod(appStore.state.periodStart, today));
</script>

<section class="clock-bar" aria-label={text.label}>
  <div>
    <span class="label">{text.label}</span>
    <strong>{formatDate(today)}</strong>
    <span class="week">{text.week(demoWeek, isoWeekNumber(today))}</span>
  </div>
  <div class="actions">
    <button onclick={appStore.advanceOneDay}>{text.plusOneDay}</button>
    <button onclick={appStore.advanceOneWeek}>{text.plusOneWeek}</button>
    <button class="reset" onclick={appStore.resetDemo}>{text.resetDemo}</button>
  </div>
</section>

<style>
  .clock-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    background: var(--color-surface-subtle);
  }

  .label,
  .week {
    color: var(--color-text-muted);
    margin: 0 var(--space-2);
  }

  .label {
    margin-left: 0;
  }

  .actions {
    display: flex;
    gap: var(--space-2);
  }

  .reset {
    margin-left: var(--space-4);
  }
</style>
