<script lang="ts">
  /** Свой прогресс: сколько пройдено, где сейчас, занятия лентой. Без оценок и мест. */
  import type { Person, StudentRecord } from '../../data/mock.types.ts';
  import { progressOf } from '../shared/facts.ts';
  import { hrefTo, router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { signOf, signText } from '../shared/stream.ts';
  import { dayOf, dayTitle } from '../shared/time.ts';
  import { projects } from '../shared/words.ts';
  import Back from './Back.svelte';
  import Days from './Days.svelte';
  import Way from './Way.svelte';

  const { person, record }: { person: Person; record: StudentRecord } = $props();

  const module = $derived(school.moduleOf(record));
  const progress = $derived(progressOf(module, record.currentStepId));
  const passed = $derived(module.projects.slice(0, progress.projectsDone));
  const study = $derived(school.studyOf(record));
  /** Ушёл: прогресс остаётся, учебных дел в нём уже нет. */
  const gone = $derived(record.left !== null);
  const before = $derived(
    school.recordsOf(person.id).filter((other) => other.id !== record.id),
  );
</script>

<svelte:head><title>Мой прогресс — Макет школы</title></svelte:head>

<div class="px-(--page) pt-3 pb-12 lg:pt-6 lg:pb-24">
  <Back to={{ screen: 'now' }} title="Сейчас" />
  {#if progress.projectsDone > 0}
    <p class="mt-3 text-lg text-muted lg:text-xl">Пройдено</p>
  {/if}
  <h1
    class="mt-1 text-[2.75rem] leading-[1.05] font-semibold tracking-tight lg:text-8xl"
  >
    {#if progress.projectsDone > 0}
      {projects(progress.projectsDone)}<br />из {progress.projectsTotal}
    {:else}
      Первый проект<br />из {progress.projectsTotal}
    {/if}
  </h1>
  <p class="mt-3 text-lg text-muted lg:mt-5 lg:text-xl">{module.title}</p>
  {#if gone}
    <p class="mt-2 text-lg lg:text-xl">
      {signText(signOf(record), school.now, person.timeZone)}
    </p>
  {/if}

  <section class="mt-8 lg:mt-14" aria-label={gone ? 'Где остановка' : 'Где сейчас'}>
    <Way {record} {module} />
  </section>
  <div class="mt-3 -ml-3 flex flex-wrap gap-x-4">
    {#if gone}
      <a class="a-quiet" href={hrefTo({ screen: 'course', itemId: module.id })}>
        Вся программа
      </a>
    {:else}
      <button type="button" class="a-quiet" onclick={() => router.openProgram()}>
        Вся программа
      </button>
    {/if}
    {#if !gone && study.kind !== 'in-session' && record.currentStepId !== null}
      <a class="a-quiet" href={hrefTo({ screen: 'pause' })}>
        {study.kind === 'paused' ? 'Продлить паузу' : 'Взять паузу'}
      </a>
    {/if}
  </div>

  <section class="mt-11 lg:mt-20" aria-labelledby="days">
    <h2 id="days" class="text-2xl font-semibold tracking-tight">По дням</h2>
    {#if record.sessions.length > 0}
      <Days {record} {module} timeZone={person.timeZone} />
    {:else}
      <p class="mt-3 text-lg text-muted">Начнёшь занятие — оно появится здесь.</p>
    {/if}
  </section>

  {#if passed.length > 0}
    <section class="mt-12 lg:mt-20" aria-labelledby="passed">
      <h2 id="passed" class="text-2xl font-semibold tracking-tight">
        Пройденные проекты
      </h2>
      <ol class="mt-2">
        {#each passed as project, index (project.id)}
          <li class="flex gap-4 border-b border-line py-4 text-lg lg:text-xl">
            <span class="w-6 shrink-0 text-muted tabular-nums">{index + 1}</span>
            {project.title}
          </li>
        {/each}
      </ol>
    </section>
  {/if}

  {#if before.length > 0}
    <section class="mt-12 lg:mt-20" aria-labelledby="before">
      <h2 id="before" class="text-2xl font-semibold tracking-tight">Раньше</h2>
      <dl class="a-facts mt-2">
        {#each before as other (other.id)}
          <div>
            <dt>{school.streamOf(other).title}</dt>
            <dd>
              {signText(signOf(other), school.now, person.timeZone)}
              {#if other.outcome}
                <span class="text-muted">
                  {dayTitle(dayOf(Date.parse(other.outcome.at), person.timeZone))}
                </span>
              {/if}
            </dd>
          </div>
        {/each}
      </dl>
    </section>
  {/if}

  {#if !gone}
    <p class="mt-12 lg:mt-20">
      <a class="a-quiet -ml-3 text-muted" href={hrefTo({ screen: 'leave' })}
        >Покинуть учёбу</a
      >
    </p>
  {/if}
</div>
