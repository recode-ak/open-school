<script lang="ts">
  /** Программа модуля: проект раскрывается до уроков. */
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import type { ModuleInfo } from '../../data/mock.types.ts';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { lessons, minutes } from '../shared/words.ts';

  const { module }: { module: ModuleInfo } = $props();

  const hasText = $derived(
    module.projects
      .flatMap((project) => project.lessons)
      .filter(({ steps }) => steps.some(({ content }) => content !== null)).length,
  );
</script>

<ol class="mt-2">
  {#each module.projects as project, index (project.id)}
    <li class="border-b border-line">
      <details class="group" open={index === 0}>
        <summary
          class="flex cursor-pointer list-none items-start gap-4 py-5 [&::-webkit-details-marker]:hidden"
        >
          <span class="w-7 shrink-0 text-xl text-muted tabular-nums lg:w-10 lg:text-2xl">
            {index + 1}
          </span>
          <span class="min-w-0 flex-1">
            <span class="block text-xl font-semibold lg:text-2xl">{project.title}</span>
            <span class="mt-1 block text-muted">{lessons(project.lessons.length)}</span>
          </span>
          <ChevronDown
            class="mt-1 size-6 shrink-0 text-muted transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <div class="pb-6 pl-11 lg:pl-14">
          <p class="max-w-2xl text-lg">{project.result}</p>
          <ol class="mt-4">
            {#each project.lessons as lesson (lesson.id)}
              {const open = $derived(lesson.steps.some(({ content }) => content !== null))}
              <li class="flex items-baseline gap-4 text-lg">
                {#if open}
                  <a
                    class="min-w-0 flex-1 py-2.5 underline decoration-line decoration-2 underline-offset-4 hover:decoration-current"
                    href={hrefTo({ screen: 'read', itemId: lesson.id })}>{lesson.title}</a
                  >
                {:else}
                  <span class="min-w-0 flex-1 py-2.5">{lesson.title}</span>
                {/if}
                <span class="shrink-0 text-base text-muted">
                  {minutes(lesson.estimatedMinutes)}
                </span>
              </li>
            {/each}
          </ol>
        </div>
      </details>
    </li>
  {/each}
</ol>
<p class="pt-4 font-mono text-sm text-muted">
  {hasText > 0
    ? 'Макет: прочитать можно подчёркнутые уроки, тексты остальных не взяты.'
    : 'Макет: тексты уроков этого модуля не взяты.'}
</p>
