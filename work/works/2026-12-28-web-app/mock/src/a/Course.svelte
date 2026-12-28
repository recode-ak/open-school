<script lang="ts">
  /** Курс: чему учит, когда начать, программа до уроков. Открыт всем. */
  import type { ModuleInfo, Person, Stream } from '../../data/mock.types.ts';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { signOf, signText } from '../shared/stream.ts';
  import { dayTitle } from '../shared/time.ts';
  import { lessons, projects, unbroken } from '../shared/words.ts';
  import Action from './Action.svelte';
  import Back from './Back.svelte';
  import Choice from './Choice.svelte';
  import Program from './Program.svelte';

  const { person, module }: { person: Person; module: ModuleInfo } = $props();

  const newcomer = $derived(school.isNewcomer(person.id));

  /** Сюда можно попасть: набор важнее идущего потока. */
  const stream = $derived(
    school.streams.find(
      ({ moduleId, status }) => moduleId === module.id && status === 'enrolling',
    ) ??
      school.streams.find(
        ({ moduleId, status }) => moduleId === module.id && status === 'running',
      ) ??
      null,
  );
  const mine = $derived(
    school.recordsOf(person.id).find((record) => school.moduleOf(record) === module) ??
      null,
  );
  const request = $derived(school.requestOf(person.id));
  /** Ушёл именно отсюда: в идущий поток не записываются, а просятся обратно. */
  const left = $derived.by(() => {
    const record = school.leftOf(person.id);
    return record && record.streamId === stream?.id ? record : null;
  });
  const back = $derived(left && school.returnOf(left).kind);

  const when = ({ status, startsOn }: Stream) =>
    status === 'enrolling'
      ? `Начало ${dayTitle(startsOn)}, набор идёт`
      : `Идёт с ${dayTitle(startsOn)}, начнёшь с первого шага`;
</script>

<svelte:head><title>{module.title} — Макет школы</title></svelte:head>

<div class="px-(--page) pt-1 pb-14 lg:pt-6 lg:pb-24">
  {#if newcomer}
    <Back to={{ screen: 'now' }} title="О школе" />
  {:else}
    <Back to={{ screen: 'school' }} title="Школа" />
  {/if}
  <h1
    class="mt-3 text-[2.375rem] leading-[1.08] font-semibold tracking-tight lg:text-7xl lg:leading-[1.03]"
  >
    {module.title}
  </h1>
  <p class="mt-4 max-w-3xl text-xl leading-relaxed lg:mt-7 lg:text-2xl">
    {unbroken(module.description)}
  </p>

  <dl class="a-facts mt-5 lg:mt-10">
    {#if mine}
      <div>
        <dt>Твоя учёба</dt>
        <dd>
          {signText(signOf(mine), school.now, person.timeZone)}
          <span class="text-muted">{school.streamOf(mine).title}</span>
        </dd>
      </div>
    {/if}
    {#if stream}
      <div>
        <dt>Поток</dt>
        <dd>
          {stream.title}
          <span class="text-muted">{when(stream)}</span>
        </dd>
      </div>
      <div>
        <dt>Ведёт</dt>
        <dd>
          <a
            class="underline decoration-line decoration-2 underline-offset-4 hover:decoration-current inline-flex min-h-11 items-center lg:-my-2.5"
            href={hrefTo({ screen: 'person', itemId: stream.mentorId })}
            >{school.person(stream.mentorId)?.name}</a
          >
        </dd>
      </div>
    {/if}
  </dl>

  {#if back === 'can-ask' || back === 'refused'}
    <Choice
      class="mt-7 max-lg:w-full lg:inline-flex lg:min-w-60"
      href={hrefTo({ screen: 'now' })}>Попроситься обратно</Choice
    >
  {:else if back === 'asked'}
    <p class="mt-6 text-xl">Твоя просьба вернуться ждёт решения.</p>
  {:else if stream && school.canEnroll(person.id, stream)}
    <Action
      class="mt-7 max-lg:w-full lg:inline-flex lg:min-w-60"
      href={hrefTo({ screen: 'enroll', itemId: stream.id })}
      >{stream.status === 'enrolling'
        ? left
          ? 'Записаться снова'
          : 'Записаться'
        : 'Попроситься в поток'}</Action
    >
  {:else if stream && request?.streamId === stream.id && request.state.status === 'requested'}
    <p class="mt-6 text-xl">Твоя заявка ждёт решения.</p>
  {/if}

  <section class="mt-12 lg:mt-20" aria-labelledby="program">
    <h2 id="program" class="text-2xl font-semibold tracking-tight">
      Программа
      <span class="mt-1 block text-lg font-normal tracking-normal text-muted">
        {projects(module.projects.length)}, {lessons(
          module.projects.flatMap((project) => project.lessons).length,
        )}
      </span>
    </h2>
    <Program {module} />
  </section>
</div>
