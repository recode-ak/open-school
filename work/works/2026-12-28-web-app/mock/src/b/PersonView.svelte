<script lang="ts">
  /** Человек в школе: кто он, где учится, что о нём пишут. */
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { signOf, signText } from '../shared/stream.ts';
  import { dayOf, dayTitle } from '../shared/time.ts';
  import { unbroken } from '../shared/words.ts';
  import StateSign from './StateSign.svelte';
  import { toneOf } from './tone.ts';

  const { id, personId }: { id: string | null; personId: string } = $props();

  const person = $derived(school.person(id ?? ''));
  const reviews = $derived(person ? school.reviewsAbout(person.id) : []);
  const leads = $derived(school.streams.filter(({ mentorId }) => mentorId === person?.id));
  const studies = $derived(person ? school.recordsOf(person.id) : []);
  const roles = {
    student_about_student: 'одногруппник',
    student_about_mentor: 'студент',
    mentor_about_student: 'ментор',
  } as const;
</script>

{#if person}
    <h1 class="b-title" tabindex="-1" data-focus>{person.name}</h1>
    <p class="mt-2 max-w-xl">{person.about ? unbroken(person.about) : 'О себе не написано.'}</p>
    <div class="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
      {#if person.id !== personId}
        <a class="b-btn b-btn-main" href={hrefTo({ screen: 'telegram', itemId: person.id })}>Написать</a>
      {/if}
      <a class="b-link" href={hrefTo({ screen: 'users', itemId: person.id })}>Открыть в users</a>
    </div>

    <section>
      <h2 class="b-h2">{leads.length > 0 ? 'Ведёт потоки' : 'Учёба'}</h2>
      <ul>
        {#each leads as stream (stream.id)}
          <li class="py-1">
            {stream.title}
            <span class="block text-muted">
              {stream.status === 'running'
                ? `идёт с ${dayTitle(stream.startsOn)}`
                : stream.status === 'enrolling'
                  ? `набор, начало ${dayTitle(stream.startsOn)}`
                  : 'завершён'}
            </span>
          </li>
        {/each}
        {#each studies as record (record.id)}
          <li class="py-1">
            {school.streamOf(record).title}
            <span class="block">
              {#if record.status === 'enrolled'}Ждёт старта потока{:else}
                {const sign = $derived(signOf(record))}
                <StateSign tone={toneOf(sign)} text={signText(sign, school.now, school.timeZone)} />
              {/if}
            </span>
          </li>
        {/each}
        {#if leads.length === 0 && studies.length === 0}<li>Пока не учится.</li>{/if}
      </ul>
    </section>

    <section>
      <h2 class="b-h2">Отзывы</h2>
      {#each reviews as review (review.id)}
        <figure>
          <blockquote>{unbroken(review.text)}</blockquote>
          <figcaption>
            <a class="b-link" href={hrefTo({ screen: 'person', itemId: review.authorId })}>{school.person(review.authorId)?.name}</a>
            <span class="text-muted">
              {roles[review.direction]}, {dayTitle(dayOf(Date.parse(review.at), school.timeZone))}
            </span>
          </figcaption>
        </figure>
      {:else}
        <p class="mt-1">Отзывов пока нет.</p>
        <p class="text-muted">Их пишут в неделю после итога или ухода.</p>
      {/each}
    </section>
  {:else}
    <h1 class="b-title" tabindex="-1" data-focus>Такого человека нет</h1>
    <a class="b-link" href={hrefTo({ screen: 'people' })}>К людям</a>
{/if}

<style>
  section {
    margin-top: 1.75rem;
  }

  figure {
    max-width: 38rem;
    padding-block: 0.875rem 0.375rem;
  }

  figure + figure {
    border-top: 1px solid var(--line);
  }

  figcaption {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 0.625rem;
  }
</style>
