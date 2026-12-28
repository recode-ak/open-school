<script lang="ts">
  /** Слева на уроке: участок дороги вокруг него. */
  import type { Lesson, ModuleInfo } from '../../data/mock.types.ts';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { unbroken } from '../shared/words.ts';
  import LessonStops from './LessonStops.svelte';
  import { roadOf } from './road.ts';
  import { projectPart, type Viewer } from './viewer.ts';

  const {
    module,
    lesson,
    viewer,
    here,
    painted,
    href,
  }: {
    module: ModuleInfo;
    lesson: Lesson;
    viewer: Viewer;
    here: number | null;
    painted: number;
    href: (lesson: Lesson) => string;
  } = $props();

  const stretches = $derived(roadOf(module.projects).stretches);
  const at = $derived(
    stretches.findIndex(({ stops }) => stops.some((stop) => stop.lesson.id === lesson.id)),
  );
  const current = $derived(stretches[at]);
  const sides = $derived([stretches[at - 1], stretches[at + 1]] as const);
</script>

{#snippet side(index: 0 | 1)}
  {const stretch = $derived(sides[index])}
  {#if stretch}
    <a class="side" href={hrefTo(projectPart(viewer, stretch.project.id))}>
      <span class="post">{stretch.number}</span>
      {unbroken(stretch.project.title)}
    </a>
  {/if}
{/snippet}

{#if current}
  <nav aria-label="Программа">
    {@render side(0)}
    <a class="side own" href={hrefTo(projectPart(viewer, current.project.id))}>
      <span class="post">{current.number}</span>
      {unbroken(current.project.title)}
    </a>
    <LessonStops stops={current.stops} {here} {painted} open={lesson.id} {href} dense />
    {@render side(1)}
  </nav>
{/if}

<style>
  nav {
    padding: 0 1rem 1rem;
  }

  .side {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.75rem;
    padding-block: 0.375rem;
    color: var(--muted);
    font-family: var(--font-sign);
    font-size: 1.0625rem;
    font-weight: 600;
    line-height: 1.2;

    &:hover {
      color: var(--ink);
    }
  }

  .own {
    color: var(--ink);
    font-weight: 750;
  }

  .post {
    flex: none;
    min-width: 1.4375rem;
    padding: 0.1875rem 0.25rem;
    border-radius: 0.3125rem;
    background: var(--road);
    color: var(--ink);
    font-size: 0.9375rem;
    font-weight: 750;
    line-height: 1;
    text-align: center;
  }
</style>
