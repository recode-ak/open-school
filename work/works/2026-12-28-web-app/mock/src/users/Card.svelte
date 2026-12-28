<script lang="ts">
  /**
   * Место под одно приложение. Рамка — от users и стоит всегда; ответ ложится
   * на неё листом. Нет ответа — видно пустое место, соседям всё равно.
   */
  import ArrowRight from '@lucide/svelte/icons/arrow-right';
  import type { Received } from '../../data/mock.types.ts';
  import { hrefTo } from '../shared/router.svelte.ts';
  import type { AppInfo } from './apps.ts';
  import type { CardAnswer } from './place.types.ts';

  const {
    app,
    reply,
    loading,
    onretry,
  }: {
    app: AppInfo;
    reply: Received<CardAnswer>;
    loading: boolean;
    onretry: () => void;
  } = $props();

  const Icon = $derived(app.icon);
  let title: HTMLElement;

  /** Спрашиваем приложение целиком, поэтому «Повторить» одна — у последнего пропуска. */
  const lastGap = $derived(
    reply.received ? reply.value.parts.findLast(({ rows }) => !rows.received) : undefined,
  );

  /** Кнопка уходит вместе с отказом: фокус остаётся на карточке. */
  const retry = () => {
    title.focus({ preventScroll: true });
    onretry();
  };
</script>

<section
  class={['card', { sheet: !loading && reply.received }]}
  aria-labelledby="app-{app.id}"
  aria-busy={loading}
>
  <header>
    <Icon class="size-6 shrink-0" aria-hidden="true" />
    <h3 id="app-{app.id}" tabindex="-1" bind:this={title}>{app.name}</h3>
    <p class="wait" role="status">{loading ? 'Загружаем' : ''}</p>
  </header>

  {#if loading}
    <div class="ghost" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  {:else if !reply.received}
    <div class="silent">
      <p role="alert">{app.silent}</p>
      <button type="button" class="u-btn" onclick={retry}>Повторить</button>
    </div>
  {:else}
    {#each reply.value.parts as part (part.title)}
      <div class="part">
        <h4>{part.title}</h4>
        {#if !part.rows.received}
          <div class="gap">
            <p>[данные не получены]</p>
            {#if part === lastGap}
              <button type="button" class="again" onclick={retry}>Повторить</button>
            {/if}
          </div>
        {:else}
          {#each part.rows.value as row (row.text)}
            {#if row.kind === 'quote'}
              <figure>
                <blockquote>{row.text}</blockquote>
                <figcaption>{row.note}</figcaption>
              </figure>
            {:else}
              <div class="row">
                <p class="what">
                  {row.text}
                  {#if row.note}<span>{row.note}</span>{/if}
                </p>
                {#each row.counts as { title, done, total } (title)}
                  <p class="count">
                    <span>{title}</span>
                    <span class="bar" aria-hidden="true">
                      <i style:width="{(done / total) * 100}%"></i>
                    </span>
                    <span>{done} из {total}</span>
                  </p>
                {/each}
              </div>
            {/if}
          {:else}
            <p>{part.empty}</p>
          {/each}
        {/if}
      </div>
    {/each}
    <a class="link" href={hrefTo(reply.value.link.to)}>
      {reply.value.link.title}
      <ArrowRight class="size-5 shrink-0" aria-hidden="true" />
    </a>
  {/if}
</section>

<style>
  .card {
    padding: 1.25rem;
    border: 2px dashed var(--slot);
    border-radius: 1rem;
    container-type: inline-size;
  }

  .sheet {
    align-self: start;
    padding-bottom: 0.5rem;
    border-color: transparent;
    background: var(--sheet);
    animation: lay 320ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }

  @keyframes lay {
    from {
      opacity: 0;
      transform: translateY(-0.5rem) scale(1.015);
    }
  }

  header {
    display: flex;
    align-items: center;
    gap: 0.625rem;
  }

  h3 {
    font-family: var(--font-poster);
    font-size: 1.75rem;
    font-weight: 800;
    line-height: 1.1;

    &:focus {
      outline: none;
    }
  }

  .wait {
    margin-left: auto;
    color: var(--muted);
  }

  .ghost {
    display: grid;
    gap: 0.75rem;
    margin-top: 1.25rem;
    animation: breathe 900ms ease-in-out infinite alternate;

    & i {
      height: 1rem;
      border-radius: 0.375rem;
      background: var(--slot);
    }

    & i:nth-child(1) {
      width: 40%;
    }

    & i:nth-child(2) {
      width: 85%;
    }

    & i:nth-child(3) {
      width: 70%;
    }

    & i:nth-child(4) {
      width: 55%;
    }
  }

  @keyframes breathe {
    to {
      opacity: 0.45;
    }
  }

  .silent {
    margin-top: 0.75rem;

    & p {
      margin-bottom: 1rem;
      font-size: 1.125rem;
    }
  }

  .part {
    margin-top: 1.25rem;
  }

  h4 {
    margin-bottom: 0.25rem;
    color: var(--muted);
  }

  /* Пропуск — дыра в листе: сквозь неё видно страницу. */
  .gap {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0 1rem;
    margin-top: 0.5rem;
    padding: 0.375rem 0.875rem;
    border: 2px dashed var(--slot);
    border-radius: 0.625rem;
    background: var(--bg);

    & p {
      padding-block: 0.375rem;
    }
  }

  .again {
    min-height: 2.75rem;
    color: var(--link);
    font-weight: 600;
    text-decoration: underline;
    text-decoration-thickness: 1.5px;
    text-underline-offset: 0.25em;
  }

  .row + .row {
    margin-top: 0.75rem;
  }

  .what {
    font-weight: 600;

    & span {
      display: block;
      font-weight: 400;
    }
  }

  /* В широкой карточке — напротив, в узкой — под названием, но у всех одинаково. */
  @container (width >= 22rem) {
    .what {
      display: flex;
      justify-content: space-between;
      gap: 1rem;

      & span {
        flex: none;
      }
    }
  }

  .count {
    display: grid;
    grid-template-columns: 3.75rem 1fr 6rem;
    align-items: center;
    gap: 0.75rem;

    & span:last-child {
      text-align: right;
    }
  }

  .bar {
    height: 0.375rem;
    border-radius: 0.25rem;
    background: var(--track);

    & i {
      display: block;
      height: 100%;
      border-radius: inherit;
      background: var(--mark);
    }
  }

  blockquote {
    line-height: 1.55;
  }

  figcaption {
    margin-top: 0.375rem;
    color: var(--muted);
  }

  .link {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    min-height: 3rem;
    margin-top: 1rem;
    border-top: 1px solid var(--line);
    color: var(--link);
    font-weight: 600;

    &:hover {
      text-decoration: underline;
      text-decoration-thickness: 2px;
      text-underline-offset: 0.25em;
    }
  }
</style>
