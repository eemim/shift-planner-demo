<script lang="ts">
  import { volunteersOf } from '../lib/domain/offerCascade';
  import { approvalWarnings } from '../lib/domain/offerDecisions';
  import type { EmployeeId, OfferRequest } from '../lib/domain/types';
  import { displayNamesOf } from '../lib/displayNames';
  import { appStore } from '../lib/state/appStore.svelte';
  import { strings } from '../lib/uiText';
  import TaskCard from './TaskCard.svelte';
  import ViolationList from './ViolationList.svelte';

  /** A sick-cover or extra-work request with its priority groups and the workers' answers. */
  let { request }: { request: OfferRequest } = $props();

  const text = strings.offerCard;
  const labels = strings.todo.label;

  const appState = $derived(appStore.state);
  const names = $derived(displayNamesOf(appState));
  const cascade = $derived(request.cascade);
  const volunteers = $derived(volunteersOf(cascade));
  const tone = $derived.by(() => {
    if (cascade.status === 'unfilled') return 'danger';
    return cascade.status === 'awaiting_approval' ? 'warning' : 'info';
  });
  const label = $derived.by(() => {
    if (cascade.status === 'unfilled') return labels.unfilled;
    return cascade.status === 'awaiting_approval' ? labels.approval : labels.offering;
  });

  function offerStatusOf(employeeId: EmployeeId): string {
    const offer = cascade.offers.find((candidate) => candidate.employeeId === employeeId);
    return offer ? text.offerStatus[offer.status] : text.notOffered;
  }
</script>

<TaskCard {tone} {label} title={names.offerRequest(request.id)}>
  <p>
    {text.status(cascade.status, cascade.currentGroupIndex + 1, names.employeeList(volunteers))}
    {#if cascade.status === 'offering' && cascade.places > 1}
      {text.placesTaken(volunteers.length, cascade.places)}
    {/if}
  </p>
  <ol class="groups">
    {#each cascade.groups as group, index (group.priority)}
      <li class:current={index === cascade.currentGroupIndex}>
        {text.group(index + 1, group.priority)}:
        {#each group.employeeIds as employeeId, position (employeeId)}
          {position > 0 ? ', ' : ''}{names.employee(employeeId)}
          <span class="offer-status">({offerStatusOf(employeeId)})</span>
        {/each}
      </li>
    {/each}
  </ol>
  {#if cascade.status === 'awaiting_approval'}
    {@const warnings = approvalWarnings(appState, request.id)}
    {#if warnings.length > 0}
      <div class="callout callout-warning" role="status">
        {text.warnings}
        <ViolationList violations={warnings} />
      </div>
    {:else}
      <p>{text.noWarnings}</p>
    {/if}
    <div class="buttons">
      <button
        class="button-primary"
        onclick={() => {
          appStore.approveOffer(request.id);
        }}
      >
        {warnings.length > 0 ? text.approveAnyway : text.approve}
      </button>
      <button
        onclick={() => {
          appStore.rejectOffer(request.id);
        }}
      >
        {text.reject}
      </button>
    </div>
  {/if}
</TaskCard>

<style>
  .groups {
    margin: 0;
    padding-left: 1.25rem;
    font-size: var(--font-size-sm);
  }

  .current {
    font-weight: 600;
  }

  .offer-status {
    color: var(--color-text-muted);
    font-weight: 400;
  }
</style>
