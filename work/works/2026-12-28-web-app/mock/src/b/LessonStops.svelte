<script lang="ts">
  /** Уроки проекта вблизи: та же дорога, но с названиями. */
  import type { Lesson } from '../../data/mock.types.ts';
  import { dayTitle } from '../shared/time.ts';
  import { unbroken } from '../shared/words.ts';
  import type { DayAtStop, Stop } from './road.ts';

  const {
    stops,
    here = null,
    painted = 0,
    marks = new Map(),
    open = null,
    href,
    dense = false,
  }: {
    stops: readonly Stop[];
    here?: number | null;
    painted?: number;
    marks?: ReadonlyMap<number, DayAtStop>;
    /** Урок, который сейчас открыт. */
    open?: string | null;
    href: (lesson: Lesson) => string;
    dense?: boolean;
  } = $props();

  const known = $derived(here !== null || painted > 0);
</script>

<ol class={[{ dense }]}>
  {#each stops as stop (stop.lesson.id)}
    {const mark = $derived(marks.get(stop.index))}
    {const state = $derived(stop.index === here ? 'here' : stop.index < painted ? 'done' : 'ahead')}
    <li class={state}>
      <a href={href(stop.lesson)} aria-current={open === stop.lesson.id ? 'page' : undefined}>
        <span class="title">{unbroken(stop.lesson.title)}</span>
        {#if known}
          <span class="sr-only">
            {state === 'here' ? ', ты здесь' : state === 'done' ? ', пройден' : ', впереди'}
          </span>
        {/if}
        {#if mark && !dense}
          <span class="day"><span class="sr-only">, занятие </span>{dayTitle(mark.day)}</span>
        {:else if !dense && state !== 'done'}
          <span class="time">{stop.lesson.estimatedMinutes} мин</span>
        {/if}
      </a>
    </li>
  {/each}
</ol>

<style>
  li {
    position: relative;
    padding-left: 1.875rem;
  }

  /* Полотно идёт от остановки к остановке. */
  li::before {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0.4375rem;
    width: 0.5rem;
    background: var(--road);
    content: '';
  }

  li:first-child::before {
    border-radius: 0.5rem 0.5rem 0 0;
  }

  li:last-child::before {
    border-radius: 0 0 0.5rem 0.5rem;
  }

  li:only-child::before {
    border-radius: 0.5rem;
  }

  li.done::before {
    background: var(--done);
  }

  li.here::before {
    background: linear-gradient(var(--done) 50%, var(--road) 50%);
  }

  li:first-child.here::before {
    background: var(--road);
  }

  li::after {
    position: absolute;
    top: 50%;
    left: 0.6875rem;
    width: 0.3125rem;
    height: 0.3125rem;
    border-radius: 50%;
    background: var(--stop-ahead);
    transform: translate(-50%, -50%);
    content: '';
  }

  li.done::after {
    background: var(--sheet);
  }

  li.here::after {
    width: 1rem;
    height: 1rem;
    border: 0.1875rem solid var(--sheet);
    background: var(--here);
    box-shadow: 0 0 0 0.125rem var(--here);
  }

  a {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 2.75rem;
    padding-block: 0.375rem;
    line-height: 1.25;
  }

  .title {
    flex: 1;
    min-width: 0;
  }

  a:hover .title {
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }

  .here .title,
  [aria-current] .title {
    font-weight: 700;
  }

  .day,
  .time {
    flex: none;
    color: var(--muted);
    font-family: var(--font-sign);
    font-size: 0.9375rem;
    font-variant-numeric: tabular-nums;
  }

  .day {
    color: var(--done-ink);
    font-weight: 600;
  }

  .dense a {
    font-family: var(--font-sign);
    font-size: 1.0625rem;
  }

  .dense [aria-current]::before {
    position: absolute;
    inset: 0.1875rem -0.5rem 0.1875rem 1.375rem;
    z-index: -1;
    border-radius: 0.375rem;
    background: var(--surface);
    content: '';
  }

  .dense li {
    z-index: 0;
  }
</style>
