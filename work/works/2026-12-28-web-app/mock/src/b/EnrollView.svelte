<script lang="ts">
  /** Записаться или попроситься в поток. Вход нарисован: ни пароля, ни кода. */
  import type { Route } from '../shared/route.ts';
  import { hrefTo, router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { dayTitle } from '../shared/time.ts';
  import Frame from './Frame.svelte';

  const { route }: { route: Route } = $props();

  const stream = $derived(school.stream(route.itemId));
  const mentor = $derived(school.person(stream?.mentorId ?? ''));
  const isOpen = $derived(stream?.status === 'enrolling');
  const isGuest = $derived(school.isGuest(route.personId));
  let saving = $state(false);
  let failed = $state(false);

  const enroll = async () => {
    if (!stream || saving) return;
    saving = true;
    failed = false;
    const result = await school.enroll(route.personId, stream, []);
    saving = false;
    if (result === 'not-recorded') {
      failed = true;
      return;
    }
    router.to({ screen: 'now' }, 'swap');
  };
</script>

<Frame>
  {#if stream && stream.status !== 'finished'}
    <h1 class="b-title" tabindex="-1" data-focus>
      {isOpen ? 'Записаться в поток' : 'Попроситься в поток'}
    </h1>
    <p class="mt-1 text-lg">{stream.title}</p>
    <p class="text-muted">
      {isOpen ? `Начало ${dayTitle(stream.startsOn)}` : `Идёт с ${dayTitle(stream.startsOn)}`}, ведёт
      {mentor?.name}
    </p>

    <ol class="way">
      <li class={[{ done: !isGuest, now: isGuest }]}>
        <h2 class="b-h2">Вход через Telegram</h2>
        {#if isGuest}
          <p>Школа узнает твоё имя и сможет присылать сообщения. Читать программу можно и без входа.</p>
          <button class="b-btn b-btn-main mt-3" onclick={() => school.signIn()}>Войти через Telegram</button>
          <p class="mock">Макет: вход нарисован, Telegram не откроется, вводить ничего не нужно.</p>
        {:else}
          <p class="text-muted">Готово.</p>
        {/if}
      </li>
      <li class={[{ now: !isGuest }]}>
        <h2 class="b-h2">{isOpen ? 'Место в потоке' : 'Заявка ментору'}</h2>
        {#if isOpen}
          <p>Запишешься — и ты сразу в потоке. Когда ментор запустит поток, придёт сообщение.</p>
        {:else}
          <p>
            Поток уже идёт, поэтому решает {mentor?.name}. Примет — начнёшь с первого урока. Откажет —
            напишет причину, подать снова можно сразу.
          </p>
        {/if}
        {#if !isGuest}
          {#if failed}
            <p role="alert" class="mt-2 font-semibold text-stop-text">Не записано, попробуй ещё раз</p>
          {/if}
          <button class="b-btn b-btn-main mt-3" disabled={saving} onclick={enroll}>
            {isOpen ? 'Записаться' : 'Отправить заявку'}
          </button>
        {/if}
      </li>
    </ol>
    <button class="b-link mt-2" onclick={() => router.back({ screen: 'now' })}>Вернуться к программе</button>
  {:else}
    <h1 class="b-title" tabindex="-1" data-focus>Записи в этот поток нет</h1>
    <a class="b-link" href={hrefTo({ screen: 'now' })}>К программе</a>
  {/if}
</Frame>

<style>
  .way {
    max-width: 34rem;
    margin-top: 1.5rem;
  }

  li {
    position: relative;
    padding: 0 0 1.75rem 2.25rem;

    &::before {
      position: absolute;
      top: 0.75rem;
      bottom: -0.75rem;
      left: 0.4375rem;
      width: 0.625rem;
      background: var(--road);
      content: '';
    }

    &:first-child::before {
      top: 0.3125rem;
      border-radius: 0.3125rem 0.3125rem 0 0;
    }

    &:last-child::before {
      bottom: 1rem;
      border-radius: 0 0 0.3125rem 0.3125rem;
    }

    &::after {
      position: absolute;
      top: 0.8125rem;
      left: 0.75rem;
      width: 0.5rem;
      height: 0.5rem;
      border-radius: 50%;
      background: var(--stop-ahead);
      transform: translate(-50%, -50%);
      content: '';
    }
  }

  .done::before {
    background: var(--done);
  }

  .done::after {
    background: var(--sheet);
  }

  .now::after {
    width: 1.375rem;
    height: 1.375rem;
    border: 0.1875rem solid var(--sheet);
    background: var(--here);
    box-shadow: 0 0 0 0.1875rem var(--here);
  }

  .mock {
    margin-top: 0.625rem;
    color: var(--muted);
    font-family: var(--font-mono);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  @media (width < 40rem) {
    .b-btn {
      width: 100%;
    }
  }
</style>
