<script lang="ts">
  import { inboxOf, unreadCount } from '../lib/domain/messages';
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
  const unread = $derived(unreadCount(appState, viewer));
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
        {text.option(text.office, unreadCount(appState, { kind: 'office' }))}
      </option>
      {#each appState.employees as employee (employee.id)}
        <option value={employee.id}>
          {text.option(
            employee.name,
            unreadCount(appState, { kind: 'employee', employeeId: employee.id }),
          )}
        </option>
      {/each}
    </select>
  </label>

  {#if viewedEmployee && openOffers.length > 0}
    <h3>{text.openOffers}</h3>
    <ul class="offers">
      {#each openOffers as request (request.id)}
        <li>
          <p>{offerText(appState, request, viewedEmployee)}</p>
          <div class="buttons">
            <button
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
    {#if unread > 0}
      <button
        class="mark-read"
        onclick={() => {
          appStore.markInboxRead(viewer);
        }}
      >
        {text.markAllRead}
      </button>
    {/if}
    <ul class="messages">
      {#each messages as message (message.id)}
        <li class:unread={message.readAt === null}>
          <span class="date">{formatShortDate(message.createdAt)}</span>
          {#if message.readAt === null}<span class="new">{text.unread}</span>{/if}
          {messageText(appState, message)}
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .inbox-panel {
    margin-top: 1.5rem;
    max-width: 60rem;
  }

  .help,
  .empty,
  .date {
    color: #59636e;
  }

  select {
    margin-left: 0.5rem;
  }

  ul {
    list-style: none;
    padding: 0;
  }

  .offers li {
    padding: 0.5rem 0.75rem;
    margin-bottom: 0.5rem;
    border: 1px solid #d4a72c;
    border-radius: 6px;
    background: #fff8c5;
  }

  .offers p {
    margin: 0 0 0.5rem;
  }

  .buttons {
    display: flex;
    gap: 0.5rem;
  }

  .messages li {
    padding: 0.3rem 0;
    border-bottom: 1px solid #d8dee4;
  }

  .unread {
    font-weight: 600;
  }

  .date {
    margin-right: 0.5rem;
  }

  .new {
    margin-right: 0.4rem;
    padding: 0 0.4rem;
    border-radius: 999px;
    background: #0969da;
    color: #ffffff;
    font-size: 0.75rem;
  }
</style>
