<script lang="ts">
  import { officeTasks, type OfficeTask } from '../lib/domain/officeTasks';
  import { volunteersOf } from '../lib/domain/offerCascade';
  import { coverRequestsOf } from '../lib/domain/sickReport';
  import type { Slot } from '../lib/domain/types';
  import { displayNamesOf } from '../lib/displayNames';
  import { appStore } from '../lib/state/appStore.svelte';
  import { formatDate, formatList, formatShortDate, strings } from '../lib/uiText';
  import OfferCard from './OfferCard.svelte';
  import PlanCard from './PlanCard.svelte';
  import TaskCard from './TaskCard.svelte';

  const text = strings.todo;

  const appState = $derived(appStore.state);
  const names = $derived(displayNamesOf(appState));
  const tasks = $derived(officeTasks(appState));
  /** Requests that are no longer a task: approved, or past any action. */
  const closedRequests = $derived.by(() => {
    const open = new Set(tasks.flatMap((task) => ('request' in task ? [task.request.id] : [])));
    return appState.offerRequests.filter((request) => !open.has(request.id));
  });

  /** Stable per task, so a card keeps its own state when the list above it changes. */
  function keyOf(task: OfficeTask): string {
    switch (task.kind) {
      case 'sick_call':
        return `sick:${task.report.id}`;
      case 'plan_next_block':
      case 'approve_draft':
        return 'plan';
      case 'offer_extra_work':
      case 'new_order':
        return `order:${task.order.id}`;
      default:
        return `offer:${task.request.id}`;
    }
  }

  function cleaningOf(date: string, slot: Slot): string {
    return strings.ordersPanel.cleaningTime(formatDate(date), slot);
  }
</script>

<section class="todo" aria-labelledby="todo-heading">
  <h2 id="todo-heading">
    {text.heading}
    {#if tasks.length > 0}
      <span class="chip chip-accent">{tasks.length}</span>
    {/if}
  </h2>

  {#if appStore.canUndoOfferStep}
    <button class="undo" onclick={appStore.undoOfferStep}>{text.undoOfferStep}</button>
  {/if}

  {#if tasks.length === 0}
    <p class="empty">{text.empty}</p>
  {/if}

  {#each tasks as task (keyOf(task))}
    {#if task.kind === 'sick_call'}
      <TaskCard
        tone="danger"
        label={text.label.sickCall}
        title={text.sickCallTitle(names.employee(task.report.employeeId))}
      >
        <p>
          {text.sickCallBody(
            formatList(task.report.dates.map(formatShortDate)),
            coverRequestsOf(appState, task.report).length,
          )}
        </p>
      </TaskCard>
    {:else if task.kind === 'plan_next_block' || task.kind === 'approve_draft'}
      <PlanCard {task} />
    {:else if task.kind === 'offer_extra_work'}
      <TaskCard
        tone="warning"
        label={text.label.order}
        title={text.extraWorkTitle(names.customer(task.order.customerId))}
      >
        <p>{text.extraWorkBody(cleaningOf(task.order.date, task.order.slot))}</p>
        {#if task.lastVolunteers.length > 0}
          <p>{text.extraWorkLastOffer(names.employeeList(task.lastVolunteers))}</p>
        {/if}
        <div class="buttons">
          <button
            class="button-primary"
            onclick={() => {
              appStore.offerExtraWork(task.order.id);
            }}
          >
            {text.offerExtraWork}
          </button>
        </div>
      </TaskCard>
    {:else if task.kind === 'new_order'}
      <TaskCard
        tone="info"
        label={text.label.order}
        title={text.newOrderTitle(names.customer(task.order.customerId))}
      >
        <p>{text.newOrderBody(cleaningOf(task.order.date, task.order.slot))}</p>
      </TaskCard>
    {:else}
      <OfferCard request={task.request} />
    {/if}
  {/each}

  {#if closedRequests.length > 0}
    <details class="closed">
      <summary>{strings.offerCard.closedHeading(closedRequests.length)}</summary>
      <ul>
        {#each closedRequests as request (request.id)}
          <li>
            <strong>{names.offerRequest(request.id)}</strong>
            {strings.offerCard.status(
              request.cascade.status,
              request.cascade.currentGroupIndex + 1,
              names.employeeList(volunteersOf(request.cascade)),
            )}
          </li>
        {/each}
      </ul>
    </details>
  {/if}
</section>

<style>
  .todo {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }

  h2 {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: 0;
    font-size: var(--font-size-lg);
  }

  /* Outlined in red so it stands out above the cards, where the office is looking. */
  .undo {
    align-self: flex-start;
    border: 2px solid var(--color-danger);
    color: var(--color-danger-text);
  }

  .undo:hover {
    background: var(--color-danger-subtle);
  }

  .empty {
    margin: 0;
    color: var(--color-text-muted);
  }

  .closed {
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);
  }

  summary {
    cursor: pointer;
    font-weight: 600;
  }

  .closed ul {
    margin: var(--space-2) 0 0;
    padding-left: 1.25rem;
  }

  .closed li {
    margin-bottom: var(--space-1);
  }
</style>
