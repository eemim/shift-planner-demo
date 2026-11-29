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
    gap: 0.75rem;
    padding: 0.75rem 1rem;
    border: 1px solid #d0d7de;
    border-radius: 6px;
    background: #f6f8fa;
  }

  .label,
  .week {
    color: #59636e;
    margin: 0 0.5rem;
  }

  .label {
    margin-left: 0;
  }

  .actions {
    display: flex;
    gap: 0.5rem;
  }

  .reset {
    margin-left: 1rem;
  }
</style>
