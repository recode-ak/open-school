<script lang="ts">
  /** Урок для чтения: целиком, без занятия и отметок. */
  import Markdown from '../shared/Markdown.svelte';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { minutes, steps } from '../shared/words.ts';
  import Back from './Back.svelte';

  const { lessonId }: { lessonId: string | null } = $props();

  const placed = $derived(
    school.modules
      .flatMap((module) =>
        module.projects.flatMap((project) =>
          project.lessons.map((lesson) => ({ module, project, lesson })),
        ),
      )
      .find(({ lesson }) => lesson.id === lessonId) ?? null,
  );
</script>

<svelte:head>
  <title>{placed?.lesson.title ?? 'Урок'} — Макет школы</title>
</svelte:head>

<main class="mx-auto max-w-[44rem] px-(--page) pt-2 pb-16 lg:px-0 lg:pt-6 lg:pb-28">
  {#if placed}
    {const { module, project, lesson } = $derived(placed)}
    <Back to={{ screen: 'course', itemId: module.id }} title="Программа" />
    <p class="mt-4 text-muted lg:mt-8">{project.title}</p>
    <h1
      class="mt-2 text-[2.375rem] leading-[1.08] font-semibold tracking-tight lg:text-6xl"
    >
      {lesson.title}
    </h1>
    <p class="mt-4 text-lg text-muted">
      {steps(lesson.steps.length)}, около {minutes(lesson.estimatedMinutes)}
    </p>
    {#each lesson.steps as step, index (step.id)}
      <section class="mt-12 lg:mt-16" aria-labelledby="step-{index}">
        <p class="text-muted">Шаг {index + 1}</p>
        <h2
          id="step-{index}"
          class="mt-1 mb-5 text-[1.75rem] leading-tight font-semibold tracking-tight lg:text-4xl"
        >
          {step.title}
        </h2>
        {#if step.content !== null}
          <Markdown source={step.content} />
        {:else}
          <p class="font-mono text-sm text-muted">Макет: текст этого шага не взят.</p>
        {/if}
      </section>
    {/each}
    <a
      class="a-quiet mt-10 -ml-3"
      href={hrefTo({ screen: 'course', itemId: module.id })}>К программе</a
    >
  {:else}
    <Back to={{ screen: 'now' }} title="В школу" />
    <h1 class="mt-3 text-4xl font-semibold tracking-tight">Такого урока нет</h1>
  {/if}
</main>
