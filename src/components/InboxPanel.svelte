<script lang="ts">
  import { inboxOf } from '../lib/domain/messages';
  import { openOffersFor } from '../lib/domain/offerRequests';
  import type { EmployeeId, MessageRecipient } from '../lib/domain/types';
  import { messageText, offerText } from '../lib/messageTemplates';
  import { appStore } from '../lib/state/appStore.svelte';
  import { formatShortDate, strings } from '../lib/uiText';

  const text = strings.inbox;
  const OFFICE_KEY = 'office';

  const appState = $derived(appStore.state);
  const viewer = $derived(appStore.viewer);
  const messages = $derived(inboxOf(appState, viewer));
  const viewedEmployee = $derived(viewer.kind === 'employee' ? viewer.employeeId : null);
  const openOffers = $derived(viewedEmployee ? openOffersFor(appState, viewedEmployee) : []);

  /** Select values: the office, or an employee id. */
  function keyOf(recipient: MessageRecipient): string {
    return recipient.kind === 'office' ? OFFICE_KEY : recipient.employeeId;
  }

  function recipientOf(key: string): MessageRecipient {
    return key === OFFICE_KEY ? { kind: 'office' } : { kind: 'employee', employeeId: key };
  }

  function answer(requestId: string, employeeId: EmployeeId, accept: boolean): void {
    appStore.respondToOffer(requestId, employeeId, accept ? 'accept' : 'decline');
  }
</script>

<section class="inbox-panel" aria-labelledby="inbox-heading">
  <h2 id="inbox-heading">{text.heading}</h2>
  <p class="help">{text.viewAsHelp}</p>
  <label>
    {text.viewAs}
    <select
      value={keyOf(viewer)}
      onchange={(event) => {
        appStore.viewAs(recipientOf(event.currentTarget.value));
      }}
    >
      <option value={OFFICE_KEY}>
        {text.office}
      </option>
      {#each appState.employees as employee (employee.id)}
        <option value={employee.id}>
          {text.option(employee.name, openOffersFor(appState, employee.id).length)}
        </option>
      {/each}
    </select>
  </label>

  {#if viewedEmployee && openOffers.length > 0}
    <h3>{text.openOffers}</h3>
    <ul class="offers">
      {#each openOffers as request (request.id)}
        <li class="callout callout-warning">
          <p>{offerText(appState, request, viewedEmployee)}</p>
          <div class="buttons">
            <button
              class="button-primary"
              onclick={() => {
                answer(request.id, viewedEmployee, true);
              }}
            >
              {text.accept}
            </button>
            <button
              onclick={() => {
                answer(request.id, viewedEmployee, false);
              }}
            >
              {text.decline}
            </button>
          </div>
        </li>
      {/each}
    </ul>
  {/if}

  <h3>{text.messages}</h3>
  {#if messages.length === 0}
    <p class="empty">{text.empty}</p>
  {:else}
    <ul class="messages">
      {#each messages as message (message.id)}
        <li>
          <span class="date">{formatShortDate(message.createdAt)}</span>
          {messageText(appState, message)}
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .inbox-panel {
    margin-top: var(--space-5);
    max-width: 60rem;
  }

  .help,
  .empty,
  .date {
    color: var(--color-text-muted);
  }

  select {
    margin-left: var(--space-2);
  }

  ul {
    list-style: none;
    padding: 0;
  }

  .offers li {
    margin-bottom: var(--space-2);
  }

  .offers p {
    margin: 0 0 var(--space-2);
  }

  .buttons {
    display: flex;
    gap: var(--space-2);
  }

  .messages li {
    padding: 0.3rem 0;
    border-bottom: 1px solid var(--color-border-subtle);
  }

  .date {
    margin-right: var(--space-2);
  }
</style>
