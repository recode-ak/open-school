<script lang="ts">
  import type { ModuleOutcome, Person, Task } from '../../data/mock.types.ts';
  import { progressOf } from '../shared/facts.ts';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { outcomeTitles } from '../shared/stream.ts';
  import { dayOf, dayTitle } from '../shared/time.ts';
  import { lessons } from '../shared/words.ts';
  import Action from './Action.svelte';
  import Confirm from './Confirm.svelte';

  const {
    task,
    person,
    ondone,
  }: {
    task: Extract<Task, { kind: 'outcome-due' }>;
    person: Person;
    ondone: () => void;
  } = $props();

  const record = $derived(school.record(task.recordId));
  const name = $derived(school.person(record?.personId ?? '')?.name ?? '');
  const progress = $derived(
    record && progressOf(school.moduleOf(record), record.currentStepId),
  );
  const day = (at: string) => dayTitle(dayOf(Date.parse(at), person.timeZone));

  let asked = $state<ModuleOutcome>('advanced');
  let open = $state(false);

  const ask = (outcome: ModuleOutcome) => {
    asked = outcome;
    open = true;
  };
</script>

{#if record && progress}
  <dl class="a-facts mt-4 lg:mt-8">
    <div>
      <dt>Программа</dt>
      <dd>
        Пройдена {record.lastStudiedAt ? day(record.lastStudiedAt) : ''}
        <span class="text-muted">
          {lessons(progress.lessonsTotal)}, проектов {progress.projectsTotal}
        </span>
      </dd>
    </div>
    <div>
      <dt>В потоке</dt>
      <dd>С {day(record.enrolledAt)}</dd>
    </div>
    <div>
      <dt>От итога зависит</dt>
      <dd>Позовут ли на следующий модуль</dd>
    </div>
  </dl>
  <a
    class="a-quiet mt-1 -ml-3 self-start"
    href={hrefTo({ screen: 'student', itemId: record.id })}>Вся карточка</a
  >

  <div class="a-action a-dock">
    <Action class="max-lg:w-full lg:min-w-60" onclick={() => ask('advanced')}>
      {outcomeTitles.advanced}
    </Action>
    <div class="flex w-full flex-wrap justify-center gap-x-3 lg:w-auto">
      {#each ['not_advanced', 'unfinished'] as const as outcome (outcome)}
        <button type="button" class="a-quiet w-auto!" onclick={() => ask(outcome)}>
          {outcomeTitles[outcome]}
        </button>
      {/each}
    </div>
  </div>

  <Confirm
    bind:open
    title="Поставить итог «{outcomeTitles[asked]}»?"
    description="{name} сразу получит сообщение об итоге.{asked === 'not_advanced'
      ? ' Дальше — после повторного прохождения модуля.'
      : ''}"
    action="Поставить итог"
    act={() => school.decide(task, { kind: 'outcome', outcome: asked })}
    {ondone}
  />
{/if}
