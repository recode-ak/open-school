<script lang="ts">
  /** Записался или попросился: кто и что решит дальше. */
  import type { EnrollmentRequest, Person, StudentRecord } from '../../data/mock.types.ts';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { clockTime, dayTitle, dayWords } from '../shared/time.ts';
  import Action from './Action.svelte';
  import Answers from './Answers.svelte';

  const {
    person,
    request,
    record,
  }: {
    person: Person;
    request: EnrollmentRequest | null;
    /** Место в потоке, который ещё не начался. */
    record: StudentRecord | null;
  } = $props();

  const stream = $derived(school.stream(record?.streamId ?? request?.streamId ?? null));
  const module = $derived(school.module(stream?.moduleId ?? null));
  const mentor = $derived(school.person(stream?.mentorId ?? ''));
  const first = $derived(module?.projects[0]?.lessons[0]);
  const readable = $derived(first?.steps.some(({ content }) => content !== null));

  const sent = $derived.by(() => {
    if (!request) return '';
    const at = Date.parse(request.requestedAt);
    return `${dayWords(at, school.now, person.timeZone)}, ${clockTime(at, person.timeZone)}`;
  });
  const answers = $derived(
    request?.questionnaire?.filter(({ answer }) => answer !== '') ?? [],
  );
</script>

<svelte:head><title>Сейчас — Макет школы</title></svelte:head>

{#if stream && module && mentor}
  <section
    class="a-hero flex flex-col px-(--page) pt-8 lg:pt-16"
    aria-label="Что сейчас"
  >
    <p class="text-lg text-muted">{stream.title}</p>
    <h1
      class="mt-3 text-[2.375rem] leading-[1.08] font-semibold tracking-tight lg:mt-4 lg:text-7xl lg:leading-[1.03]"
    >
      {record ? `Ты в потоке, начало ${dayTitle(stream.startsOn)}` : `Заявка у ментора: ответит ${mentor.name}`}
    </h1>
    <p class="mt-4 max-w-2xl text-xl leading-relaxed lg:mt-7 lg:text-2xl">
      {#if record}
        Больше ничего не нужно: когда ментор запустит поток, придёт сообщение. Ведёт
        {mentor.name}.
      {:else}
        Поток уже идёт, поэтому решение за ментором. Ответ придёт в Telegram.
      {/if}
    </p>
    <div class="a-action">
      {#if first && readable}
        <Action class="max-lg:w-full" href={hrefTo({ screen: 'read', itemId: first.id })}>
          Прочитать первый урок
        </Action>
      {:else}
        <Action
          class="max-lg:w-full"
          href={hrefTo({ screen: 'course', itemId: module.id })}
        >
          Посмотреть программу
        </Action>
      {/if}
      <a
        class="a-quiet"
        href={hrefTo({ screen: 'telegram', itemId: mentor.id })}
        aria-label="Написать ментору">Написать</a
      >
    </div>
  </section>

  {#if record}
    <div class="px-(--page) pt-6 pb-6 lg:pt-16 lg:pb-24">
      <a class="a-quiet -ml-3 text-muted" href={hrefTo({ screen: 'leave' })}
        >Покинуть учёбу</a
      >
    </div>
  {:else if request}
    <div class="px-(--page) pt-10 pb-10 lg:pt-24 lg:pb-24">
      <section aria-labelledby="then">
        <h2 id="then" class="text-2xl font-semibold tracking-tight">Что дальше</h2>
        <dl class="a-facts mt-2">
          <div>
            <dt>Заявка подана</dt>
            <dd>{sent}</dd>
          </div>
          <div>
            <dt>Если примет</dt>
            <dd>Начнёшь с первого шага, в своём темпе</dd>
          </div>
          <div>
            <dt>Если откажет</dt>
            <dd>Напишет причину, подать снова можно сразу</dd>
          </div>
        </dl>
      </section>
      {#if answers.length > 0}
        <section class="mt-12 lg:mt-20" aria-labelledby="answers">
          <h2 id="answers" class="text-2xl font-semibold tracking-tight">Твоя анкета</h2>
          <div class="mt-2"><Answers {answers} /></div>
        </section>
      {/if}
    </div>
  {/if}
{/if}
