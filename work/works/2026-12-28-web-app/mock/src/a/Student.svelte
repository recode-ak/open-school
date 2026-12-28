<script lang="ts">
  /** Карточка студента: что случилось, где он, когда занимался. */
  import type { Person, StudentRecord } from '../../data/mock.types.ts';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { signOf, signText } from '../shared/stream.ts';
  import { dayOf, dayTitle } from '../shared/time.ts';
  import Action from './Action.svelte';
  import Back from './Back.svelte';
  import Days from './Days.svelte';
  import NotReceived from './NotReceived.svelte';
  import Reviews from './Reviews.svelte';
  import Way from './Way.svelte';

  const { viewer, record }: { viewer: Person; record: StudentRecord } = $props();

  const student = $derived(school.person(record.personId));
  const stream = $derived(school.streamOf(record));
  const module = $derived(school.moduleOf(record));

  /** Задача смотрящего об этом студенте. */
  const task = $derived(
    school
      .tasksOf(viewer.id)
      .find((task) => 'recordId' in task && task.recordId === record.id) ?? null,
  );
  const decision = $derived(
    task?.kind === 'outcome-due'
      ? 'Поставить итог'
      : task?.kind === 'return-request'
        ? 'Решить просьбу'
        : null,
  );
  const reminder = $derived(school.reminderOf(record.id));
  const isMentor = $derived(stream.mentorId === viewer.id);
  const isMe = $derived(record.personId === viewer.id);
  const sign = $derived(signOf(record));
  const day = (at: string) => dayTitle(dayOf(Date.parse(at), viewer.timeZone));
</script>

<svelte:head><title>{student?.name} — Макет школы</title></svelte:head>

<div class="px-(--page) pt-3 pb-12 lg:pt-6 lg:pb-24">
  {#if isMentor}
    <Back to={{ screen: 'now' }} title="Поток" />
  {:else}
    <Back to={{ screen: 'person', itemId: record.personId }} title={student?.name ?? 'Человек'} />
  {/if}

  <div class="sm:flex sm:items-end sm:gap-10">
    <div class="sm:flex-1">
      <h1 class="mt-3 text-5xl font-semibold tracking-tight lg:text-7xl">
        {student?.name}
      </h1>
      <p class="mt-3 text-xl lg:mt-5 lg:text-2xl">
        {signText(sign, school.now, viewer.timeZone)}
      </p>
      <p class="mt-1 text-lg text-muted">{stream.title}</p>
    </div>

    {#if !isMe}
      <div class="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2">
        {#if decision && task}
          <Action
            class="max-sm:w-full"
            href={hrefTo({ screen: 'tasks', itemId: task.id })}>{decision}</Action
          >
          <a
            class="a-quiet max-sm:w-full"
            href={hrefTo({ screen: 'telegram', itemId: record.personId })}>Написать</a
          >
        {:else}
          <Action
            class="max-sm:w-full sm:min-w-60"
            href={hrefTo({ screen: 'telegram', itemId: record.personId })}
            >Написать</Action
          >
        {/if}
      </div>
    {/if}
  </div>

  {#if record.left?.reason}
    <figure class="mt-8 max-w-3xl border-l-3 border-line pl-5 lg:mt-12">
      <blockquote class="text-lg lg:text-xl">{record.left.reason}</blockquote>
      <figcaption class="mt-2 text-muted">Причина ухода</figcaption>
    </figure>
  {/if}

  {#if sign.kind === 'silent' && record.idle && (isMentor || isMe)}
    <section class="mt-10 lg:mt-16" aria-labelledby="terms">
      <h2 id="terms" class="text-2xl font-semibold tracking-tight">Сроки</h2>
      <dl class="a-facts mt-2">
        {#if record.idle.studentToldAt}
          <div>
            <dt>Школа напомнила</dt>
            <dd>
              {day(record.idle.studentToldAt)}
              {#if isMentor}
                <span class="text-muted">
                  {student?.name} видит задачу «Учёба стоит»
                </span>
              {/if}
            </dd>
          </div>
        {/if}
        <div>
          <dt>Запись «перестал учиться»</dt>
          <dd>
            {dayTitle(record.idle.lapsesOn)}
            <span class="text-muted">Школа сделает её сама, если занятий не будет</span>
          </dd>
        </div>
        {#if reminder !== undefined}
          <div>
            <dt>Напоминание тебе</dt>
            <dd>{reminder === null ? 'Не напоминать' : dayTitle(reminder)}</dd>
          </div>
        {/if}
      </dl>
    </section>
  {/if}

  <section class="mt-10 lg:mt-16" aria-labelledby="way">
    <h2 id="way" class="mb-4 text-2xl font-semibold tracking-tight">Прогресс</h2>
    {#if school.partMissing}
      <NotReceived />
    {:else}
      <Way {record} {module} />
    {/if}
  </section>

  <section class="mt-12 lg:mt-20" aria-labelledby="days">
    <h2 id="days" class="text-2xl font-semibold tracking-tight">Последние занятия</h2>
    {#if record.sessions.length > 0}
      <Days {record} {module} timeZone={viewer.timeZone} limit={4} />
    {:else}
      <p class="mt-3 text-lg text-muted">Занятий ещё не было.</p>
    {/if}
  </section>

  <section class="mt-12 lg:mt-20" aria-labelledby="reviews">
    <h2 id="reviews" class="text-2xl font-semibold tracking-tight">Отзывы</h2>
    <Reviews personId={record.personId} timeZone={viewer.timeZone} />
  </section>

  <section class="mt-12 lg:mt-20" aria-labelledby="about">
    <h2 id="about" class="text-2xl font-semibold tracking-tight">О себе</h2>
    <p class="mt-3 max-w-3xl text-lg lg:text-xl">
      {student?.about ?? 'Не заполнено.'}
    </p>
    {#if school.hasUsersPage(record.personId)}
      <a
        class="a-quiet mt-3 -ml-3"
        href={hrefTo({ screen: 'users', itemId: record.personId })}>Открыть в users</a
      >
    {/if}
  </section>
</div>
