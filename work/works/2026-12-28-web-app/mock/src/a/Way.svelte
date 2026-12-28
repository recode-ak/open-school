<script lang="ts">
  /** Где человек в модуле: проекты полосой, словами — проект, урок, шаг. */
  import type { ModuleInfo, StudentRecord } from '../../data/mock.types.ts';
  import { progressOf } from '../shared/facts.ts';
  import Steps from './Steps.svelte';

  const { record, module }: { record: StudentRecord; module: ModuleInfo } = $props();

  const progress = $derived(progressOf(module, record.currentStepId));
  const current = $derived(progress.current);
</script>

<Steps
  total={progress.projectsTotal}
  current={current ? current.projectNumber - 1 : null}
/>
{#if current}
  <p class="mt-4 text-xl font-semibold lg:text-2xl">{current.project.title}</p>
  <p class="mt-1 text-lg text-muted">
    Проект {current.projectNumber} из {progress.projectsTotal}, пройдено уроков
    {progress.lessonsDone} из {progress.lessonsTotal}
  </p>
  <p class="mt-4 text-lg">
    {current.lesson.title}<br />
    <span class="text-muted">
      Шаг {current.stepNumber} из {current.lesson.steps.length}: {current.step.title}
    </span>
  </p>
{:else}
  <p class="mt-4 text-xl font-semibold lg:text-2xl">Программа пройдена</p>
  <p class="mt-1 text-lg text-muted">
    Проекты {progress.projectsDone} из {progress.projectsTotal}, уроки
    {progress.lessonsDone} из {progress.lessonsTotal}
  </p>
{/if}
