<script lang="ts">
  /** Состояние: форма и слова, цвет только помогает. */
  import type { Tone } from './tone.ts';

  const { tone, text }: { tone: Tone; text: string } = $props();
</script>

<span class="state {tone}"><span class="shape" aria-hidden="true"></span>{text}</span>

<style>
  .state {
    display: inline-flex;
    align-items: baseline;
    gap: 0.4375rem;
    line-height: 1.25;
  }

  .shape {
    flex: none;
    align-self: center;
    width: 0.625rem;
    height: 0.625rem;
    border-radius: 50%;
    background: var(--stop-ahead);
  }

  .done .shape {
    background: var(--done);
  }

  .plain .shape {
    border: 2px solid var(--stop-ahead);
    background: none;
  }

  /* Пауза — две полоски, «стоит» — квадрат, «ждёт» — ромб. */
  .rest .shape {
    border-inline: 0.1875rem solid var(--rest-text);
    border-radius: 0;
    background: none;
  }

  .wait .shape {
    border-radius: 1px;
    background: var(--wait-text);
    transform: rotate(45deg) scale(0.9);
  }

  .stop .shape {
    border-radius: 1px;
    background: var(--stop-text);
  }

  .rest,
  .wait,
  .stop {
    font-weight: 650;
  }

  .rest {
    color: var(--rest-text);
  }

  .wait {
    color: var(--wait-text);
  }

  .stop {
    color: var(--stop-text);
  }
</style>
