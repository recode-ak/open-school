<script lang="ts">
  /** Две недели точками: занятие, пауза, день без занятия. */
  import { dayTitle, weekday } from '../shared/time.ts';
  import { days as daysWord, steps as stepsWord } from '../shared/words.ts';
  import type { StudyDay } from '../shared/days.ts';

  const { days, big = false }: { days: readonly StudyDay[]; big?: boolean } = $props();

  const studied = $derived(days.filter(({ mark }) => mark === 'studied').length);
  const paused = $derived(days.filter(({ mark }) => mark === 'paused').length);
  const unknown = $derived(days.filter(({ mark }) => mark === 'unknown').length);

  const words = (day: StudyDay): string => {
    const title = `${weekday(day.day)}, ${dayTitle(day.day)}`;
    switch (day.mark) {
      case 'studied':
        return `${title}: ${day.steps > 0 ? stepsWord(day.steps) : 'занятие'}`;
      case 'paused':
        return `${title}: пауза`;
      case 'none':
        return `${title}: без занятий`;
      default:
        return `${title}: данных нет`;
    }
  };
</script>

<span class={['dots', { big }]} style:--count={days.length}>
  <span class="sr-only">
    За {daysWord(days.length)}: с занятиями {daysWord(studied)}{paused ? `, на паузе ${daysWord(paused)}` : ''}{unknown
      ? `, о ${unknown} нет данных`
      : ''}
  </span>
  {#each days as day (day.day)}
    <span class={day.mark} title={words(day)} aria-hidden="true"></span>
  {/each}
</span>

<style>
  .dots {
    display: grid;
    grid-template-columns: repeat(var(--count), 1fr);
    align-items: center;
    width: calc(var(--count) * 0.5625rem);
    height: 1rem;
  }

  .dots > span:not(.sr-only) {
    position: relative;
    height: 100%;
  }

  .dots > span:not(.sr-only)::before {
    position: absolute;
    top: 50%;
    left: 50%;
    border-radius: 50%;
    transform: translate(-50%, -50%);
    content: '';
  }

  .studied::before {
    width: 0.5rem;
    height: 0.5rem;
    background: var(--done);
  }

  .none::before {
    width: 0.1875rem;
    height: 0.1875rem;
    background: var(--stop-ahead);
  }

  .paused::before {
    width: 100%;
    height: 0.1875rem;
    border-radius: 0 !important;
    background: var(--rest-text);
  }

  .big {
    width: 100%;
    max-width: 22rem;
    height: 1.5rem;

    & .studied::before {
      width: 0.875rem;
      height: 0.875rem;
    }

    & .none::before {
      width: 0.375rem;
      height: 0.375rem;
    }

    & .paused::before {
      height: 0.25rem;
    }
  }
</style>
