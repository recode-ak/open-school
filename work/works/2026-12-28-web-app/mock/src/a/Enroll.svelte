<script lang="ts">
  /** Запись: вход нарисован, потом анкета одной страницей. */
  import { tick } from 'svelte';
  import X from '@lucide/svelte/icons/x';
  import type { Person, Stream } from '../../data/mock.types.ts';
  import { router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { dayTitle } from '../shared/time.ts';
  import Action from './Action.svelte';
  import NotRecorded from './NotRecorded.svelte';

  const { person, stream }: { person: Person; stream: Stream } = $props();

  const joinsNow = $derived(stream.status === 'enrolling');
  const mentor = $derived(school.person(stream.mentorId));

  const questions = school.questions;
  let answers = $state(questions.map(() => ''));
  let form = $state<HTMLFormElement>();
  let status = $state<'idle' | 'sending' | 'not-recorded'>('idle');

  const signIn = () => {
    school.signIn();
    scrollTo(0, 0);
  };

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (status === 'sending') return;
    status = 'sending';
    const result = await school.enroll(
      person.id,
      stream,
      questions.map((question, index) => ({
        question,
        answer: answers[index]?.trim() ?? '',
      })),
    );
    status = result === 'done' ? 'idle' : 'not-recorded';
    if (result === 'done') return router.to({ screen: 'now' }, 'swap');
    await tick();
    form?.scrollIntoView({ block: 'end' });
  };
</script>

<svelte:head><title>Запись — Макет школы</title></svelte:head>

<main
  class="mx-auto flex max-w-xl flex-col px-(--page) pt-2 lg:pt-10 lg:pb-20"
  style:min-height="calc(100svh - 2.75rem)"
  style:--tabs="0rem"
>
  <div class="flex items-center justify-between gap-4">
    <p class="text-lg text-muted">{stream.title}</p>
    <button
      type="button"
      class="-mr-3 grid size-12 shrink-0 place-items-center rounded-lg hover:bg-surface"
      aria-label="Закрыть запись"
      onclick={() => router.back({ screen: 'now' })}
    >
      <X class="size-6" aria-hidden="true" />
    </button>
  </div>

  {#if school.isGuest(person.id)}
    <h1
      class="mt-3 text-[2.375rem] leading-[1.08] font-semibold tracking-tight lg:text-6xl"
    >
      Войди через Telegram
    </h1>
    <p class="mt-4 text-xl leading-relaxed">
      Школа узнает твоё имя и сможет тебе ответить.
    </p>
    <div
      class="mt-8 flex items-center gap-4 rounded-3xl border-2 border-dashed border-line p-5"
    >
      <span
        class="grid size-12 shrink-0 place-items-center rounded-full bg-surface text-xl font-semibold"
        aria-hidden="true">{person.name.charAt(0)}</span
      >
      <p>
        <span class="text-xl font-semibold">{person.name}</span><br />
        <span class="font-mono text-sm text-muted">
          Макет: входа нет, ничего вводить не нужно
        </span>
      </p>
    </div>
    <div class="a-action pb-4">
      <Action class="w-full" onclick={signIn}>Войти</Action>
    </div>
  {:else}
    <h1
      class="mt-3 text-[2.375rem] leading-[1.08] font-semibold tracking-tight lg:text-6xl"
    >
      Расскажи о себе
    </h1>
    <p class="mt-4 text-xl leading-relaxed">
      {joinsNow
        ? `Поток начнётся ${dayTitle(stream.startsOn)}.`
        : `Поток уже идёт, поэтому решает ${mentor?.name}: ответы помогут.`}
      Любой вопрос можно пропустить.
    </p>
    <form
      bind:this={form}
      class="flex flex-1 scroll-mb-6 flex-col"
      onsubmit={submit}
    >
      <div class="mt-6 space-y-7">
        {#each questions as question, index (question)}
          <div>
            <label class="block text-lg font-medium" for="question-{index}">
              {question}
            </label>
            <textarea
              id="question-{index}"
              bind:value={answers[index]}
              rows={index === questions.length - 1 ? 5 : 1}
              class="mt-2 block w-full resize-none rounded-xl border-2 border-line bg-bg px-4 py-3 text-lg focus:border-ink focus:outline-none"
            ></textarea>
          </div>
        {/each}
      </div>
      <p class="mt-5 font-mono text-sm text-muted">
        Макет: вопросы — из анкеты другого курса, готовых ответов к ним нет.
      </p>
      <div class="a-action a-dock">
        {#if status === 'not-recorded'}
          <div class="basis-full"><NotRecorded /></div>
        {/if}
        <Action class="w-full" type="submit" busy={status === 'sending'}>
          {joinsNow ? 'Записаться' : 'Отправить заявку'}
        </Action>
      </div>
    </form>
  {/if}
</main>
