<script lang="ts">
  import { volunteersOf, type OfferResponse, type OfferStatus } from '../lib/domain/offerCascade';
  import { approvalWarnings } from '../lib/domain/offerDecisions';
  import type { EmployeeId, OfferRequest } from '../lib/domain/types';
  import { displayNamesOf } from '../lib/displayNames';
  import { appStore } from '../lib/state/appStore.svelte';
  import { strings } from '../lib/uiText';
  import Avatar from './Avatar.svelte';
  import TaskCard from './TaskCard.svelte';
  import ViolationList from './ViolationList.svelte';

  /**
   * A sick-cover or extra-work request: its priority groups, each worker's answer, and the
   * buttons that stand in for the workers' phones and for the office's decision.
   */
  let { request }: { request: OfferRequest } = $props();

  const text = strings.offerCard;
  const labels = strings.todo.label;

  const CHIP_TONE: Readonly<Record<OfferStatus, string>> = {
    pending: 'chip-accent',
    accepted: 'chip-success',
    declined: '',
    filled: '',
    rejected: 'chip-danger',
  };

  const appState = $derived(appStore.state);
  const names = $derived(displayNamesOf(appState));
  const employeesById = $derived(
    new Map(appState.employees.map((employee) => [employee.id, employee])),
  );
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

  function offerStatusOf(employeeId: EmployeeId): OfferStatus | undefined {
    return cascade.offers.find((offer) => offer.employeeId === employeeId)?.status;
  }

  function canAnswer(employeeId: EmployeeId): boolean {
    return cascade.status === 'offering' && offerStatusOf(employeeId) === 'pending';
  }

  function answer(employeeId: EmployeeId, response: OfferResponse): void {
    appStore.respondToOffer(request.id, employeeId, response);
  }
</script>

<TaskCard {tone} {label} title={names.offerRequest(request.id)}>
  <p>
    {text.status(cascade.status, cascade.currentGroupIndex + 1, names.employeeList(volunteers))}
    {#if cascade.status === 'offering' && cascade.places > 1}
      {text.placesTaken(volunteers.length, cascade.places)}
    {/if}
  </p>

  {#each cascade.groups as group, index (group.priority)}
    {@const offered = index <= cascade.currentGroupIndex}
    <section class="group" class:current={index === cascade.currentGroupIndex}>
      <h4 class="eyebrow">
        {text.group(index + 1, group.priority)}
        {#if !offered}
          <span class="chip not-offered">{text.notOffered}</span>
        {/if}
      </h4>
      <ul>
        {#each group.employeeIds as employeeId (employeeId)}
          {@const status = offerStatusOf(employeeId)}
          {@const name = names.employee(employeeId)}
          {@const employee = employeesById.get(employeeId)}
          <li>
            {#if employee}
              <Avatar {employee} small />
            {/if}
            <span class="name">{name}</span>
            {#if canAnswer(employeeId)}
              <span class="replies">
                <button
                  class="reply accept"
                  aria-label={text.acceptsLabel(name)}
                  onclick={() => {
                    answer(employeeId, 'accept');
                  }}
                >
                  ✓ {text.accepts}
                </button>
                <button
                  class="reply decline"
                  aria-label={text.declinesLabel(name)}
                  onclick={() => {
                    answer(employeeId, 'decline');
                  }}
                >
                  ✗ {text.declines}
                </button>
              </span>
            {:else if status}
              <span class="chip {CHIP_TONE[status]}">{text.offerStatus[status]}</span>
            {/if}
          </li>
        {/each}
      </ul>
    </section>
  {/each}

  {#if cascade.status === 'offering'}
    <p class="simulated">{text.simulated}</p>
  {/if}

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
  .group {
    margin-bottom: var(--space-2);
    padding: var(--space-2);
    border-radius: var(--radius);
    color: var(--color-text-muted);
  }

  .group.current {
    background: var(--color-surface-subtle);
    color: var(--color-text);
  }

  h4 {
    margin-bottom: var(--space-1);
    color: inherit;
  }

  .not-offered {
    margin-left: var(--space-1);
    font-weight: 400;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-2);
    padding: var(--space-1) 0;
    font-size: var(--font-size-sm);
  }

  .name {
    flex: 1;
    min-width: 0;
    font-weight: 600;
  }

  li .chip {
    margin-left: auto;
  }

  .replies {
    display: flex;
    gap: var(--space-1);
    margin-left: auto;
  }

  .reply {
    padding: 0.1rem 0.55rem;
    font-size: var(--font-size-xs);
  }

  .reply.accept {
    border-color: var(--color-success-border);
    background: var(--color-success-subtle);
  }

  .reply.decline {
    border-color: var(--color-danger-border);
    background: var(--color-danger-subtle);
  }

  .simulated {
    color: var(--color-text-muted);
    font-style: italic;
  }
</style>
