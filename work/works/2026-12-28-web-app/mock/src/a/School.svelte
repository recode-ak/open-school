<script lang="ts">
  /** Школа: модули курса, люди, своя страница. */
  import type { ModuleInfo, Person } from '../../data/mock.types.ts';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { signOf, signText } from '../shared/stream.ts';
  import { dayTitle } from '../shared/time.ts';
  import { lessons, projects } from '../shared/words.ts';

  const { person }: { person: Person } = $props();

  const stream = $derived(
    school.mentoredBy(person.id) ??
      school.stream(school.recordOf(person.id)?.streamId ?? null),
  );
  const groups = $derived(stream && school.groupsOf(stream));
  /** Кто сейчас в потоке, по алфавиту: порядок ничего не значит. */
  const mates = $derived(
    groups
      ? [...groups.waiting, ...groups.silent, ...groups.paused, ...groups.studying]
          .filter(({ record, personId }) => record && !record.left && personId !== person.id)
          .map(({ personId }) => school.person(personId))
          .filter((mate) => mate !== null)
          .toSorted((a, b) => a.name.localeCompare(b.name, 'ru'))
      : [],
  );
  const mentors = $derived(
    [...new Set(school.streams.map(({ mentorId }) => mentorId))]
      .map((id) => school.person(id))
      .filter((mentor) => mentor !== null)
      .filter(({ id }) => id !== person.id),
  );
  const reviews = $derived(school.reviewsAbout(person.id).length);

  /** Своё — первым, потом набор, потом размер. */
  const stateOf = (module: ModuleInfo): string => {
    const mine = school
      .recordsOf(person.id)
      .find((record) => school.moduleOf(record) === module);
    if (mine) return signText(signOf(mine), school.now, person.timeZone);
    const next = school.streams.find(
      ({ moduleId, status }) => moduleId === module.id && status === 'enrolling',
    );
    if (next) return `Набор в поток, начало ${dayTitle(next.startsOn)}`;
    const running = school.streams.find(
      ({ moduleId, status }) => moduleId === module.id && status === 'running',
    );
    return running ? 'Поток идёт' : '';
  };
</script>

<svelte:head><title>Школа — Макет школы</title></svelte:head>

{#snippet row(href: string, title: string, note: string, more: string)}
  <li class="border-b border-line">
    <a class="group block py-5" {href}>
      <span
        class="block text-xl font-semibold decoration-line decoration-2 underline-offset-4 group-hover:underline"
        >{title}</span
      >
      {#if note}<span class="mt-0.5 block text-lg">{note}</span>{/if}
      {#if more}<span class="mt-0.5 block text-muted">{more}</span>{/if}
    </a>
  </li>
{/snippet}

<div class="px-(--page) pt-10 pb-10 lg:pt-20 lg:pb-24">
  <h1 class="text-4xl font-semibold tracking-tight lg:text-6xl">Школа</h1>

  <div class="mt-9 space-y-11 lg:mt-16 lg:space-y-16">
    <section class="group-of" aria-labelledby="courses">
      <h2 id="courses">Fullstack JS</h2>
      <ul>
        {#each school.modules as module (module.id)}
          {@render row(
            hrefTo({ screen: 'course', itemId: module.id }),
            module.title,
            stateOf(module),
            `${projects(module.projects.length)}, ${lessons(module.projects.flatMap((project) => project.lessons).length)}`,
          )}
        {/each}
      </ul>
    </section>

    <section class="group-of" aria-labelledby="me">
      <h2 id="me">Ты</h2>
      <ul>
        {@render row(
          hrefTo({ screen: 'person', itemId: person.id }),
          'Моя страница',
          reviews > 0 ? `Отзывов о тебе: ${reviews}` : 'Отзывов о тебе пока нет',
          'Её видят все',
        )}
      </ul>
    </section>

    {#if mentors.length > 0}
      <section class="group-of" aria-labelledby="mentors">
        <h2 id="mentors">Ведут потоки</h2>
        <ul>
          {#each mentors as mentor (mentor.id)}
            {@render row(
              hrefTo({ screen: 'person', itemId: mentor.id }),
              mentor.name,
              `Отзывов: ${school.reviewsAbout(mentor.id).length}`,
              '',
            )}
          {/each}
        </ul>
      </section>
    {/if}

    {#if mates.length > 0 && stream}
      <section class="group-of" aria-labelledby="mates">
        <h2 id="mates">{school.mentoredBy(person.id) ? 'Твой поток' : 'Твоя группа'}</h2>
        <ul class="grid grid-cols-2 gap-x-6 lg:grid-cols-3">
          {#each mates as mate (mate.id)}
            <li class="border-b border-line">
              <a
                class="flex min-h-14 items-center text-lg font-medium decoration-line decoration-2 underline-offset-4 hover:underline"
                href={hrefTo({ screen: 'person', itemId: mate.id })}>{mate.name}</a
              >
            </li>
          {/each}
        </ul>
      </section>
    {/if}
  </div>
</div>

<style>
  .group-of > h2 {
    font-size: 1.5rem;
    font-weight: 600;
    letter-spacing: -0.025em;
  }

  @media (width >= 64rem) {
    .group-of {
      display: grid;
      grid-template-columns: 14rem 1fr;
    }

    .group-of > h2 {
      padding-top: 1.1rem;
    }
  }
</style>
