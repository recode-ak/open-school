<script lang="ts">
  /** Страница человека: о себе, учёба, отзывы. Открыта всем. */
  import type { Person } from '../../data/mock.types.ts';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { openSignOf, signText } from '../shared/stream.ts';
  import Action from './Action.svelte';
  import Back from './Back.svelte';
  import Reviews from './Reviews.svelte';

  const { viewer, person }: { viewer: Person; person: Person } = $props();

  const isMe = $derived(viewer.id === person.id);
  const records = $derived(
    school.recordsOf(person.id).filter(({ status }) => status !== 'enrolled'),
  );
  const leads = $derived(school.streams.filter(({ mentorId }) => mentorId === person.id));
  const states = { enrolling: 'Набор идёт', running: 'Идёт', finished: 'Завершён' } as const;
</script>

<svelte:head><title>{person.name} — Макет школы</title></svelte:head>

<div class="px-(--page) pt-1 pb-14 lg:pt-6 lg:pb-24">
  {#if school.isNewcomer(viewer.id)}
    <Back to={{ screen: 'now' }} title="О школе" />
  {:else}
    <Back to={{ screen: 'school' }} title="Школа" />
  {/if}

  <div class="sm:flex sm:items-end sm:gap-10">
    <div class="sm:flex-1">
      <h1 class="mt-3 text-5xl font-semibold tracking-tight lg:text-7xl">
        {person.name}
      </h1>
      {#if isMe}
        <p class="mt-3 text-lg text-muted lg:mt-5">Эту страницу видят все</p>
      {:else if leads.length > 0}
        <p class="mt-3 text-lg text-muted lg:mt-5">Ментор</p>
      {/if}
    </div>
    {#if !isMe}
      <Action
        class="mt-7 max-sm:w-full sm:min-w-60"
        href={hrefTo({ screen: 'telegram', itemId: person.id })}>Написать</Action
      >
    {/if}
  </div>

  <section class="mt-10 lg:mt-16" aria-labelledby="about">
    <h2 id="about" class="text-2xl font-semibold tracking-tight">О себе</h2>
    <p class={['mt-3 max-w-3xl text-lg leading-relaxed lg:text-xl', !person.about && 'text-muted']}>
      {person.about ?? 'Не заполнено.'}
    </p>
    {#if school.hasUsersPage(person.id)}
      <a
        class="a-quiet mt-2 -ml-3"
        href={hrefTo({ screen: 'users', itemId: person.id })}>Открыть в users</a
      >
    {/if}
  </section>

  {#if leads.length > 0}
    <section class="mt-12 lg:mt-20" aria-labelledby="leads">
      <h2 id="leads" class="text-2xl font-semibold tracking-tight">Ведёт</h2>
      <dl class="a-facts mt-2">
        {#each leads.toReversed() as stream (stream.id)}
          <div>
            <dt>{states[stream.status]}</dt>
            <dd>
              <a
                class="underline decoration-line decoration-2 underline-offset-4 hover:decoration-current inline-flex min-h-11 items-center lg:-my-2.5"
                href={hrefTo({ screen: 'course', itemId: stream.moduleId })}
                >{stream.title}</a
              >
            </dd>
          </div>
        {/each}
      </dl>
    </section>
  {/if}

  {#if records.length > 0}
    <section class="mt-12 lg:mt-20" aria-labelledby="study">
      <h2 id="study" class="text-2xl font-semibold tracking-tight">Учёба</h2>
      <ul class="mt-1">
        {#each records as record (record.id)}
          <li class="border-b border-line">
            <a
              class="group block py-5"
              href={isMe && record.status === 'active'
                ? hrefTo({ screen: 'progress' })
                : hrefTo({ screen: 'student', itemId: record.id })}
            >
              <span
                class="block text-xl font-semibold decoration-line decoration-2 underline-offset-4 group-hover:underline"
                >{school.streamOf(record).title}</span
              >
              <span class="mt-0.5 block text-lg">
                {signText(openSignOf(record), school.now, viewer.timeZone)}
              </span>
            </a>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  <section class="mt-12 lg:mt-20" aria-labelledby="reviews">
    <h2 id="reviews" class="text-2xl font-semibold tracking-tight">Отзывы</h2>
    <Reviews personId={person.id} timeZone={viewer.timeZone} />
  </section>
</div>
