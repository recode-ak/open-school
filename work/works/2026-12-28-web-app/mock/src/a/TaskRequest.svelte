<script lang="ts">
  import type { Task } from '../../data/mock.types.ts';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import type { Decision } from '../shared/tasks.ts';
  import { dayTitle } from '../shared/time.ts';
  import Action from './Action.svelte';
  import Answers from './Answers.svelte';
  import Decline from './Decline.svelte';
  import NotRecorded from './NotRecorded.svelte';

  const {
    task,
    sending,
    failed,
    decide,
    ondone,
  }: {
    task: Extract<Task, { kind: 'enrollment-request' }>;
    sending: boolean;
    failed: boolean;
    decide: (decision: Decision) => void;
    ondone: () => void;
  } = $props();

  const request = $derived(school.request(task.requestId));
  const person = $derived(school.person(request?.personId ?? ''));
  const stream = $derived(school.stream(request?.streamId ?? null));

  /** Рассказ своими словами важнее вариантов: он последний в анкете. */
  const answers = $derived(request?.questionnaire?.toReversed() ?? []);

  let declining = $state(false);
</script>

{#if request && person && stream}
  <p class="mt-4 text-xl lg:mt-6 lg:text-2xl">
    {stream.title}. Поток идёт с {dayTitle(stream.startsOn)}, начинать — с первого шага.
  </p>
  <div class="mt-4 lg:mt-8">
    {#if answers.length > 0}
      <Answers {answers} />
    {:else}
      <p class="text-lg text-muted">Анкета не заполнена.</p>
    {/if}
  </div>
  <a
    class="a-quiet mt-1 -ml-3 self-start"
    href={hrefTo({ screen: 'telegram', itemId: person.id })}>Написать</a
  >

  <div class="a-action a-dock">
    {#if failed}
      <div class="basis-full"><NotRecorded /></div>
    {/if}
    <Action
      class="max-lg:w-full lg:min-w-60"
      busy={sending}
      onclick={() => decide({ kind: 'accept' })}>Принять</Action
    >
    <button type="button" class="a-quiet" onclick={() => (declining = true)}>
      Отклонить
    </button>
  </div>

  <Decline
    bind:open={declining}
    {task}
    title="Отклонить заявку?"
    description="{person.name} получит твою причину."
    {ondone}
  />
{/if}
