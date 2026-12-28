<script lang="ts">
  /** Отказ — только с причиной: человек прочитает её. */
  import type { Task } from '../../data/mock.types.ts';
  import { school } from '../shared/school.svelte.ts';
  import Confirm from './Confirm.svelte';

  let {
    open = $bindable(),
    task,
    title,
    description,
    ondone,
  }: {
    open: boolean;
    task: Task;
    title: string;
    description: string;
    ondone: () => void;
  } = $props();

  const LIMIT = 500;

  let reason = $state('');
  let empty = $state(false);
  let field = $state<HTMLTextAreaElement>();

  const act = () => {
    empty = reason.trim() === '';
    if (!empty) return school.decide(task, { kind: 'decline', reason });
    field?.focus();
    return null;
  };
</script>

<Confirm bind:open {title} {description} action="Отклонить" {act} {ondone}>
  <label class="mt-5 block font-medium" for="reason">Причина</label>
  <textarea
    id="reason"
    bind:this={field}
    bind:value={reason}
    oninput={() => (empty = false)}
    rows="3"
    maxlength={LIMIT}
    aria-invalid={empty}
    aria-describedby={empty ? 'reason-empty' : undefined}
    class="mt-2 w-full resize-none rounded-xl border-2 border-line bg-bg p-3.5 text-lg focus:border-ink focus:outline-none"
  ></textarea>
  {#if empty}
    <p id="reason-empty" class="mt-1 font-medium text-alert" role="alert">
      Напиши причину: её прочитают
    </p>
  {/if}
</Confirm>
