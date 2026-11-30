<script lang="ts">
  import { volunteersOf } from '../lib/domain/offerCascade';
  import { approvalWarnings } from '../lib/domain/offerDecisions';
  import type { EmployeeId, OfferRequest } from '../lib/domain/types';
  import { displayNamesOf } from '../lib/displayNames';
  import { appStore } from '../lib/state/appStore.svelte';
  import { strings } from '../lib/uiText';
  import ViolationList from './ViolationList.svelte';

  const text = strings.offerPanel;

  const appState = $derived(appStore.state);
  const names = $derived(displayNamesOf(appState));
  const requests = $derived(appState.offerRequests);

  function volunteerNames(request: OfferRequest): string {
    return names.employeeList(volunteersOf(request.cascade));
  }

  function offerStatusOf(request: OfferRequest, employeeId: EmployeeId): string {
    const offer = request.cascade.offers.find((candidate) => candidate.employeeId === employeeId);
    return offer ? text.offerStatus[offer.status] : text.notOffered;
  }
</script>

<section class="offer-panel" aria-labelledby="offer-panel-heading">
  <h2 id="offer-panel-heading">{text.heading}</h2>
  {#if requests.length === 0}
    <p class="empty">{text.empty}</p>
  {/if}
  {#each requests as request (request.id)}
    {@const cascade = request.cascade}
    <article
      class="card request"
      class:needs-office={cascade.status === 'awaiting_approval' || cascade.status === 'unfilled'}
      class:done={cascade.status === 'approved'}
    >
      <h3>{names.offerRequest(request.id)}</h3>
      <p class="status">
        {text.status(cascade.status, cascade.currentGroupIndex + 1, volunteerNames(request))}
        {#if cascade.status === 'offering' && cascade.places > 1}
          {text.placesTaken(volunteersOf(cascade).length, cascade.places)}
        {/if}
      </p>
      <ol class="groups">
        {#each cascade.groups as group, index (group.priority)}
          <li class:current={index === cascade.currentGroupIndex}>
            {text.group(index + 1, group.priority)}:
            {#each group.employeeIds as employeeId, position (employeeId)}
              {position > 0 ? ', ' : ''}{names.employee(employeeId)}
              <span class="offer-status">({offerStatusOf(request, employeeId)})</span>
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
    </article>
  {/each}
</section>

<style>
  .offer-panel {
    margin-top: var(--space-5);
    max-width: 60rem;
  }

  .empty,
  .offer-status {
    color: var(--color-text-muted);
  }

  .request {
    margin-bottom: var(--space-3);
  }

  .request h3 {
    margin: var(--space-1) 0;
    font-size: var(--font-size-base);
  }

  .status {
    margin: var(--space-1) 0;
  }

  /* Requests the office has to act on stand out. */
  .needs-office {
    border-color: var(--color-warning-border);
    border-left: 4px solid var(--color-warning-border);
  }

  .done {
    color: var(--color-text-muted);
    box-shadow: none;
  }

  .groups {
    margin: var(--space-1) 0;
    padding-left: 1.25rem;
  }

  .current {
    font-weight: 600;
  }

  .buttons {
    display: flex;
    gap: var(--space-2);
    margin: var(--space-2) 0;
  }
</style>
