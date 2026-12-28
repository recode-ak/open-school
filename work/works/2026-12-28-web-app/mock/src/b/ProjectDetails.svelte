<script lang="ts">
  /** Участок дороги вблизи: зачем он, какие уроки, что получится. */
  import type { Lesson } from '../../data/mock.types.ts';
  import { duration, lessons as lessonsWord, unbroken } from '../shared/words.ts';
  import LessonStops from './LessonStops.svelte';
  import type { DayAtStop, Stretch } from './road.ts';

  const {
    stretch,
    here = null,
    painted = 0,
    marks,
    lessonHref,
    inline = false,
  }: {
    stretch: Stretch;
    here?: number | null;
    painted?: number;
    marks?: ReadonlyMap<number, DayAtStop>;
    lessonHref: (lesson: Lesson) => string;
    /** На самой дороге: название проекта уже стоит над ним. */
    inline?: boolean;
  } = $props();

  const total = $derived(
    stretch.stops.reduce((sum, { lesson }) => sum + lesson.estimatedMinutes, 0),
  );
</script>

<section class={{ 'on-road': inline }} aria-label="Проект {stretch.number}">
  {#if !inline}
    <p class="number">Проект {stretch.number}</p>
    <h2 class="b-h2">{unbroken(stretch.project.title)}</h2>
  {/if}
  <p class="goal">{unbroken(stretch.project.goal)}</p>
  <p class="size">{lessonsWord(stretch.stops.length)}, примерно {duration(total)}</p>
  <div class="stops">
    <LessonStops stops={stretch.stops} {here} {painted} {marks} href={lessonHref} />
  </div>
  <h3>Что получится</h3>
  <p class="result">{unbroken(stretch.project.result)}</p>
</section>

<style>
  .number {
    color: var(--muted);
    font-family: var(--font-sign);
    font-weight: 600;
  }

  .goal {
    margin-top: 0.625rem;
  }

  .size {
    margin-top: 0.375rem;
    color: var(--muted);
  }

  .stops {
    margin-top: 0.75rem;
  }

  h3 {
    margin-top: 1rem;
    font-weight: 700;
  }

  .result {
    margin-top: 0.125rem;
    font-size: 1rem;
    line-height: 1.4;
  }

  .on-road {
    padding: 0.875rem 0.875rem 1rem;
    border-radius: 0.75rem;
    background: var(--sheet);

    & .goal {
      margin-top: 0;
    }
  }
</style>
