<script lang="ts">
  import { officeTasks, type OfficeTask } from '../lib/domain/officeTasks';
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

  .empty {
    margin: 0;
    color: var(--color-text-muted);
  }
</style>
