<script lang="ts">
  /** Своя задача студента: вернуться к учёбе или честно взять паузу. */
  import type { Task } from '../../data/mock.types.ts';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { dayTitle } from '../shared/time.ts';
  import { days } from '../shared/words.ts';
  import Action from './Action.svelte';

  const { task }: { task: Extract<Task, { kind: 'study-stalled' }> } = $props();

  const record = $derived(school.record(task.recordId));
</script>

{#if record?.idle}
  <p class="mt-4 max-w-2xl text-xl lg:mt-8 lg:text-2xl">
    Без занятий: {days(record.idle.days)}. Не до учёбы — возьми паузу, и срок
    остановится. Иначе {dayTitle(record.idle.lapsesOn)} запись закроется.
  </p>
{/if}
<div class="a-action a-dock">
  <Action class="max-lg:w-full" href={hrefTo({ screen: 'now' })}>К учёбе</Action>
  <a class="a-quiet" href={hrefTo({ screen: 'pause' })}>Взять паузу</a>
</div>
