<script lang="ts">
  /** Своя задача студента: вернуться к учёбе, взять паузу или уйти. */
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
    Без занятий: {days(record.idle.days)}. Если сейчас не до учёбы, можно взять паузу:
    её дни не считаются. Не начнёшь занятие — {dayTitle(record.idle.lapsesOn)}
    запишем, что ты перестал учиться.
  </p>
{/if}
<div class="a-action a-dock">
  <Action class="max-lg:w-full" href={hrefTo({ screen: 'now' })}>К учёбе</Action>
  <div class="flex w-full flex-wrap justify-center gap-x-3 lg:w-auto">
    <a class="a-quiet w-auto!" href={hrefTo({ screen: 'pause' })}>Взять паузу</a>
    <a class="a-quiet w-auto!" href={hrefTo({ screen: 'leave' })}>Покинуть учёбу</a>
  </div>
</div>
