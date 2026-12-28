<script lang="ts">
  import Check from '@lucide/svelte/icons/check';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import X from '@lucide/svelte/icons/x';
  import { Dialog } from 'bits-ui';
  import { SvelteSet } from 'svelte/reactivity';
  import type { StudentRecord } from '../../data/mock.types.ts';
  import { markOf, type PlacedStep, progressOf } from '../shared/facts.ts';
  import { formatRoute, partOf, type Route } from '../shared/route.ts';
  import { router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { lessons, steps } from '../shared/words.ts';

  const { record, route }: { record: StudentRecord; route: Route } = $props();

  const module = $derived(school.moduleOf(record));
  const progress = $derived(progressOf(module, record.currentStepId));
  const current = $derived(progress.current);

  const stepsOf = $derived(Map.groupBy(progress.steps, ({ lesson }) => lesson));

  /** Раскрытые проекты и уроки; при открытии — те, где человек сейчас. */
  const opened = new SvelteSet<string>();

  $effect(() => {
    if (!route.program) return;
    opened.clear();
    if (!current) return;
    opened.add(current.project.id);
    opened.add(current.lesson.id);
  });

  const toggle = (id: string) => {
    if (!opened.delete(id)) opened.add(id);
  };

  const showCurrent = (event: Event) => {
    const list = event.currentTarget;
    if (!(list instanceof HTMLElement)) return;
    event.preventDefault();
    list.focus();
    requestAnimationFrame(() => {
      const row = list.querySelector('[data-here]');
      row?.scrollIntoView({ block: 'center' });
    });
  };

  /** Шаг открывается вместо программы: «Назад» ведёт туда, где был. */
  const openStep = (event: MouseEvent, { step, index }: PlacedStep) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const stepId = index === current?.index ? null : step.id;
    router.to({ screen: 'lesson', stepId }, 'swap');
  };
</script>

{#snippet sign(mark: 'done' | 'current' | 'ahead')}
  <span class="grid size-6 shrink-0 place-items-center">
    {#if mark === 'done'}
      <Check class="size-4.5" strokeWidth={2.6} aria-hidden="true" />
      <span class="sr-only">пройдено</span>
    {:else if mark === 'current'}
      <span class="size-3.5 rounded-full bg-action ring-2 ring-ink"></span>
      <span class="sr-only">ты здесь</span>
    {:else}
      <span class="size-2 rounded-full bg-line"></span>
      <span class="sr-only">впереди</span>
    {/if}
  </span>
{/snippet}

<Dialog.Root
  open={route.program}
  onOpenChange={(open) => {
    if (!open) router.closeProgram();
  }}
>
  <Dialog.Portal>
    <Dialog.Overlay class="a-veil fixed inset-0 z-50 bg-black/45" />
    <Dialog.Content
      class="a-panel fixed inset-y-0 left-0 z-50 flex w-full flex-col bg-bg outline-none lg:w-[30rem]"
      onOpenAutoFocus={showCurrent}
    >
      <div class="flex items-start gap-3 border-b border-line py-4 pr-2 pl-5">
        <div class="min-w-0 flex-1">
          <Dialog.Title class="text-2xl font-semibold tracking-tight">
            {module.title}
          </Dialog.Title>
          <Dialog.Description class="mt-0.5 text-muted">
            Уроки {progress.lessonsDone} из {progress.lessonsTotal}, проекты
            {progress.projectsDone} из {progress.projectsTotal}
          </Dialog.Description>
        </div>
        <Dialog.Close
          class="grid size-11 place-items-center rounded-lg hover:bg-surface"
          aria-label="Закрыть программу"
        >
          <X class="size-6" aria-hidden="true" />
        </Dialog.Close>
      </div>

      <ol
        class="flex-1 overflow-y-auto overscroll-contain pb-[calc(env(safe-area-inset-bottom)+1rem)]"
      >
        {#each module.projects as project, projectIndex (project.id)}
          {const mark = $derived(
            markOf(projectIndex + 1, current?.projectNumber ?? null),
          )}
          <li class="border-b border-line">
            <button
              type="button"
              class="flex min-h-14 w-full items-start gap-3 px-5 py-3.5 text-left hover:bg-surface focus-visible:-outline-offset-4"
              aria-expanded={opened.has(project.id)}
              onclick={() => toggle(project.id)}
            >
              {@render sign(mark)}
              <span class="flex-1">
                <span
                  class={[
                    'block font-medium',
                    mark === 'current' && 'font-semibold',
                  ]}>{project.title}</span
                >
                <span class="text-sm text-muted">
                  Проект {projectIndex + 1}, {lessons(project.lessons.length)}
                </span>
              </span>
              <ChevronDown
                class={[
                  'mt-0.5 size-5 shrink-0 text-muted transition-transform',
                  opened.has(project.id) && 'rotate-180',
                ]}
                aria-hidden="true"
              />
            </button>

            {#if opened.has(project.id)}
              <ol class="pb-3">
                {#each project.lessons as lesson (lesson.id)}
                  {const placed = $derived(stepsOf.get(lesson) ?? [])}
                  {const lessonMark = $derived(
                    markOf(
                      placed[0]?.lessonNumber ?? 0,
                      current?.lessonNumber ?? null,
                    ),
                  )}
                  <li>
                    <button
                      type="button"
                      class="flex min-h-11 w-full items-start gap-3 py-2.5 pr-5 pl-8 text-left hover:bg-surface focus-visible:-outline-offset-4"
                      aria-expanded={opened.has(lesson.id)}
                      onclick={() => toggle(lesson.id)}
                    >
                      {@render sign(lessonMark)}
                      <span
                        class={[
                          'flex-1',
                          lessonMark === 'current' && 'font-semibold',
                        ]}>{lesson.title}</span
                      >
                      <span class="shrink-0 text-sm leading-6 text-muted">
                        {steps(lesson.steps.length)}
                      </span>
                    </button>

                    {#if opened.has(lesson.id)}
                      <ol class="pb-2">
                        {#each placed as item (item.step.id)}
                          {const stepMark = $derived(
                            markOf(item.index, current?.index ?? null),
                          )}
                          <li>
                            <a
                              href={formatRoute(
                                partOf(route, {
                                  screen: 'lesson',
                                  stepId: item.step.id,
                                }),
                              )}
                              data-here={stepMark === 'current' ? '' : undefined}
                              aria-current={stepMark === 'current'
                                ? 'step'
                                : undefined}
                              class={[
                                'flex min-h-11 items-start gap-3 py-2.5 pr-5 pl-14 hover:bg-surface focus-visible:-outline-offset-4',
                                stepMark === 'current' &&
                                  'bg-surface font-semibold',
                                stepMark === 'ahead' && 'text-muted',
                              ]}
                              onclick={(event) => openStep(event, item)}
                            >
                              {@render sign(stepMark)}
                              <span class="flex-1">{item.step.title}</span>
                            </a>
                          </li>
                        {/each}
                      </ol>
                    {/if}
                  </li>
                {/each}
              </ol>
            {/if}
          </li>
        {/each}
      </ol>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
