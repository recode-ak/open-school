<script lang="ts">
  import type { Person, Task } from '../../data/mock.types.ts';
  import { progressOf } from '../shared/facts.ts';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import type { Decision } from '../shared/tasks.ts';
  import { dayOf, dayTitle } from '../shared/time.ts';
  import Action from './Action.svelte';
  import Decline from './Decline.svelte';
  import NotRecorded from './NotRecorded.svelte';

  const {
    task,
    person,
    sending,
    failed,
    decide,
    ondone,
  }: {
    task: Extract<Task, { kind: 'return-request' }>;
    person: Person;
    sending: boolean;
    failed: boolean;
    decide: (decision: Decision) => void;
    ondone: () => void;
  } = $props();

  const record = $derived(school.record(task.recordId));
  const name = $derived(school.person(record?.personId ?? '')?.name ?? '');
  const current = $derived(
    record && progressOf(school.moduleOf(record), record.currentStepId).current,
  );

  let declining = $state(false);
</script>

{#if record}
  {#if task.message}
    <blockquote class="mt-5 max-w-3xl text-xl leading-relaxed lg:mt-8 lg:text-2xl">
      «{task.message}»
    </blockquote>
  {/if}
  <dl class="a-facts mt-4 lg:mt-8">
    {#if record.left}
      <div>
        <dt>Уход</dt>
        <dd>
          {dayTitle(dayOf(Date.parse(record.left.at), person.timeZone))}
          {#if record.left.reason}
            <span class="text-muted">{record.left.reason}</span>
          {/if}
        </dd>
      </div>
    {/if}
    {#if current}
      <div>
        <dt>Продолжит с шага</dt>
        <dd>
          {current.step.title}
          <span class="text-muted">
            {current.lesson.title}, проект {current.projectNumber}
          </span>
        </dd>
      </div>
    {/if}
  </dl>
  <a
    class="a-quiet mt-1 -ml-3 self-start"
    href={hrefTo({ screen: 'student', itemId: record.id })}>Вся карточка</a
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
    title="Отклонить просьбу?"
    description="{name} получит твою причину и сможет попроситься снова."
    {ondone}
  />
{/if}
