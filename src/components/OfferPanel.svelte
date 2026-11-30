<script lang="ts">
  import { volunteersOf } from '../lib/domain/offerCascade';
  import { approvalWarnings } from '../lib/domain/offerDecisions';
  import { jobsOfRequest } from '../lib/domain/offerRequests';
  import type { EmployeeId, OfferRequest } from '../lib/domain/types';
  import { displayNamesOf } from '../lib/displayNames';
  import { appStore } from '../lib/state/appStore.svelte';
  import { formatDate, strings } from '../lib/uiText';
  import ViolationList from './ViolationList.svelte';

  const text = strings.offerPanel;

  const appState = $derived(appStore.state);
  const names = $derived(displayNamesOf(appState));
  const requests = $derived(appState.offerRequests);

  function title(request: OfferRequest): string {
    const date = formatDate(request.subject.date);
    if (request.subject.kind === 'sick_cover') {
      return text.sickCoverTitle(names.employee(request.subject.absentEmployeeId), date);
    }
    const customers = jobsOfRequest(appState, request).map((job) => names.customer(job.customerId));
    return text.extraWorkTitle(customers.join(text.listSeparator), date);
  }

  function volunteerNames(request: OfferRequest): string {
    return volunteersOf(request.cascade).map(names.employee).join(text.listSeparator);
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
    <article class="request status-{cascade.status}">
      <h3>{title(request)}</h3>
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
          <div class="warnings" role="status">
            {text.warnings}
            <ViolationList violations={warnings} />
          </div>
        {:else}
          <p>{text.noWarnings}</p>
        {/if}
        <div class="buttons">
          <button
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
    margin-top: 1.5rem;
    max-width: 60rem;
  }

  .empty,
  .offer-status {
    color: #59636e;
  }

  .request {
    padding: 0.5rem 1rem;
    margin-bottom: 0.75rem;
    border: 1px solid #d0d7de;
    border-radius: 6px;
  }

  .request h3 {
    margin: 0.25rem 0;
    font-size: 1rem;
  }

  .status {
    margin: 0.25rem 0;
  }

  /* Requests the office has to act on stand out. */
  .status-awaiting_approval,
  .status-unfilled {
    border-color: #d4a72c;
    background: #fff8c5;
  }

  .status-approved {
    color: #59636e;
  }

  .groups {
    margin: 0.25rem 0;
    padding-left: 1.25rem;
  }

  .current {
    font-weight: 600;
  }

  .warnings {
    color: #82071e;
  }

  .buttons {
    display: flex;
    gap: 0.5rem;
    margin: 0.5rem 0;
  }
</style>
