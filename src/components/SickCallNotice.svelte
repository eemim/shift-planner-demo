<script lang="ts">
  import { coverRequestsOf, sickReportsOn } from '../lib/domain/sickReport';
  import { displayNamesOf } from '../lib/displayNames';
  import { appStore } from '../lib/state/appStore.svelte';
  import { formatList, formatShortDate, strings } from '../lib/uiText';

  const text = strings.sickCallNotice;

  const appState = $derived(appStore.state);
  const names = $derived(displayNamesOf(appState));
  const reports = $derived(sickReportsOn(appState, appState.today));
</script>

{#each reports as report (report.id)}
  <p class="sick-call" role="status">
    {text.reported(
      names.employee(report.employeeId),
      formatList(report.dates.map(formatShortDate)),
      coverRequestsOf(appState, report).length,
    )}
  </p>
{/each}

<style>
  .sick-call {
    padding: 0.5rem 1rem;
    border: 1px solid #ff8182;
    border-left-width: 6px;
    border-radius: 6px;
    background: #ffebe9;
    font-weight: 600;
  }
</style>
