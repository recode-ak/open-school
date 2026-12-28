<script lang="ts">
  /** Пришёл по ссылке: что за школа, чему учат, кто ведёт, когда начать. */
  import type { Person } from '../../data/mock.types.ts';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { dayTitle } from '../shared/time.ts';
  import { lessons, projects, unbroken } from '../shared/words.ts';
  import Action from './Action.svelte';

  const { person }: { person: Person } = $props();

  const stream = $derived(
    school.streams.find(({ status }) => status === 'enrolling') ?? null,
  );
  const first = $derived(school.module(stream?.moduleId ?? null));
  const mentor = $derived(school.person(stream?.mentorId ?? ''));
  const review = $derived(school.reviewsAbout(mentor?.id ?? '').at(-1));
</script>

<svelte:head><title>Open School — Макет школы</title></svelte:head>

{#if stream && first && mentor}
  <section class="a-hero flex flex-col px-(--page) pt-4 lg:pt-14" aria-label="Школа">
    <p class="text-lg text-muted">Школа программирования</p>
    <h1
      class="mt-3 text-[min(2.75rem,10vw)] leading-[1.05] font-semibold tracking-tight lg:mt-4 lg:max-w-4xl lg:text-8xl"
    >
      Начни программировать с нуля
    </h1>
    <p class="mt-5 max-w-2xl text-xl leading-relaxed lg:mt-8 lg:text-2xl">
      Проходишь урок за уроком, пишешь свой код. Поток ведёт ментор, учиться
      можно в школе и на расстоянии.
    </p>
    <div class="a-action">
      <p class="basis-full text-lg">
        {stream.title}<br />
        <span class="text-muted">Начало {dayTitle(stream.startsOn)}, набор идёт</span>
      </p>
      <Action
        class="max-lg:w-full lg:min-w-60"
        href={hrefTo({ screen: 'enroll', itemId: stream.id })}>Записаться</Action
      >
      <a class="a-quiet" href={hrefTo({ screen: 'course', itemId: first.id })}>
        Посмотреть программу
      </a>
    </div>
  </section>

  <div class="px-(--page) pt-12 pb-14 lg:pt-28 lg:pb-28">
    <section class="lg:grid lg:grid-cols-[14rem_1fr]" aria-labelledby="learn">
      <h2 id="learn" class="text-2xl font-semibold tracking-tight">Чему научишься</h2>
      <ol class="mt-1 lg:-mt-6">
        {#each school.modules as module (module.id)}
          <li class="border-b border-line">
            <a
              class="group block py-6"
              href={hrefTo({ screen: 'course', itemId: module.id })}
            >
              <span
                class="text-xl font-semibold decoration-line decoration-2 underline-offset-4 group-hover:underline lg:text-2xl"
                >{module.title}</span
              >
              <span class="mt-2 block max-w-2xl text-lg">{unbroken(module.description)}</span>
              <span class="mt-2 block text-muted">
                {projects(module.projects.length)}, {lessons(
                  module.projects.flatMap((project) => project.lessons).length,
                )}
              </span>
            </a>
          </li>
        {/each}
      </ol>
    </section>

    <section
      class="mt-14 lg:mt-24 lg:grid lg:grid-cols-[14rem_1fr]"
      aria-labelledby="mentor"
    >
      <h2 id="mentor" class="text-2xl font-semibold tracking-tight">Кто ведёт</h2>
      <div class="mt-4 max-w-2xl lg:mt-0">
        <p class="text-xl font-semibold lg:text-2xl">{mentor.name}</p>
        <p class="mt-2 text-lg leading-relaxed">{mentor.about}</p>
        {#if review}
          <figure class="mt-7 border-l-3 border-line pl-5">
            <blockquote class="text-lg leading-relaxed">{review.text}</blockquote>
            <figcaption class="mt-2 text-muted">
              {school.person(review.authorId)?.name}, {school.stream(review.streamId)
                ?.title}
            </figcaption>
          </figure>
        {/if}
        <a
          class="a-quiet mt-3 -ml-3"
          href={hrefTo({ screen: 'person', itemId: mentor.id })}
        >
          Все отзывы: {school.reviewsAbout(mentor.id).length}
        </a>
      </div>
    </section>

    <p class="mt-14 font-mono text-sm text-muted lg:mt-24">
      Макет: {person.name} без входа. Цены, адреса и расписания в данных нет.
    </p>
  </div>
{/if}
