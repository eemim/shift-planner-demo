<script lang="ts">
  import type { Employee } from '../lib/domain/types';
  import { formatContract } from '../lib/uiText';
  import Avatar from './Avatar.svelte';

  /**
   * An employee as a table row header: avatar, name with contract, and an optional detail
   * line (e.g. the week's hours). Shared by the schedule and the balances.
   */
  let {
    employee,
    detail,
    small = false,
  }: { employee: Employee; detail?: string; small?: boolean } = $props();
</script>

<span class="employee">
  <Avatar {employee} {small} />
  <span>
    <span class="name">
      {employee.name}
      <span class="muted">{formatContract(employee.contractPct)}</span>
    </span>
    {#if detail}
      <span class="muted detail">{detail}</span>
    {/if}
  </span>
</span>

<style>
  .employee {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .name {
    display: block;
    font-weight: 600;
  }

  .muted {
    font-size: var(--font-size-xs);
    font-weight: 400;
    color: var(--color-text-muted);
  }

  .detail {
    display: block;
  }
</style>
