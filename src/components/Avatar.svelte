<script lang="ts">
  import type { Employee } from '../lib/domain/types';
  import { initialsOf } from '../lib/displayNames';

  /** An employee's initials in a ring of their contract colour; the name is shown next to it. */
  let { employee, small = false }: { employee: Employee; small?: boolean } = $props();
</script>

<span class="avatar contract-{employee.contractPct}" class:small aria-hidden="true">
  {initialsOf(employee.name)}
</span>

<style>
  .avatar {
    display: inline-grid;
    flex: none;
    place-items: center;
    width: 2rem;
    height: 2rem;
    border: 2px solid var(--contract-colour);
    border-radius: var(--radius-pill);
    background: var(--color-surface);
    color: var(--color-text);
    font-size: var(--font-size-xs);
    font-weight: 700;
    line-height: 1;
  }

  .small {
    width: 1.6rem;
    height: 1.6rem;
    font-size: 0.6875rem;
  }
</style>
