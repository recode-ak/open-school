<script lang="ts">
  /** Лента хода: дни с занятиями и паузами, новые сверху. */
  import type { ModuleInfo, StudentRecord } from '../../data/mock.types.ts';
  import { sessionFacts } from '../shared/facts.ts';
  import { feedOf } from '../shared/feed.ts';
  import { school } from '../shared/school.svelte.ts';
  import { clockRange, dayOf, dayTitle, weekday } from '../shared/time.ts';
  import { steps } from '../shared/words.ts';

  const {
    record,
    module,
    timeZone,
    limit = Number.POSITIVE_INFINITY,
  }: {
    record: StudentRecord;
    module: ModuleInfo;
    /** Пояс того, кто смотрит. */
    timeZone: string;
    /** Сколько последних дней показать. */
    limit?: number;
  } = $props();

  const feed = $derived(feedOf(record, module, timeZone));
  const shown = $derived(feed.days.slice(0, limit));
</script>

<ol>
  {#each shown as { day, items } (day)}
    <li class="border-b border-line py-5 lg:grid lg:grid-cols-[14rem_1fr] lg:py-6">
      <h3 class="text-lg font-semibold lg:text-xl">
        {dayTitle(day)}
        <span class="font-normal text-muted">{weekday(day)}</span>
      </h3>
      <div class="space-y-5">
        {#each items as item (item.at)}
          {#if item.kind === 'pause'}
            {const ended = $derived(item.pause.ended)}
            <p class="mt-1 text-lg lg:mt-0">
              Пауза по {dayTitle(item.pause.lastDay)}{#if ended?.by === 'study'}<span
                  class="text-muted"
                  >, кончилась занятием {dayTitle(
                    dayOf(Date.parse(ended.at), timeZone),
                  )}</span
                >{/if}
            </p>
          {:else}
            {const facts = $derived(sessionFacts(item.session, school.now))}
            <div class="mt-1 lg:mt-0">
              <p class="text-lg">
                {item.session.closed
                  ? clockRange(facts.startedAt, facts.endedAt, timeZone)
                  : 'Занятие идёт'}<span class="text-muted"
                  >, {facts.stepsDone > 0 ? steps(facts.stepsDone) : 'шагов нет'}</span
                >
              </p>
              {#each item.projects as project (project.id)}
                <p class="mt-1.5 font-semibold">Пройден проект «{project.title}»</p>
              {/each}
              <ul class="mt-1.5 space-y-1.5">
                {#each Map.groupBy(item.steps, ({ lesson }) => lesson) as [lesson, placed] (lesson.id)}
                  <li>
                    {lesson.title}
                    <span class="block text-muted">
                      {placed.map(({ step }) => step.title).join(' · ')}
                    </span>
                  </li>
                {/each}
              </ul>
            </div>
          {/if}
        {/each}
      </div>
    </li>
  {/each}
</ol>

{#if shown.length < feed.days.length}
  <p class="pt-4 text-muted">Здесь последние {shown.length} из {feed.days.length} дней.</p>
{:else if !feed.fromStart}
  <p class="pt-4 font-mono text-sm text-muted">Макет: занятия раньше не взяты.</p>
{/if}
