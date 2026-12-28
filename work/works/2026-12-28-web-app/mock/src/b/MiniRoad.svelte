<script lang="ts">
  /** Та же дорога, выпрямленная в строку: проекты — участки, точка — место. */
  import type { ModuleInfo } from '../../data/mock.types.ts';
  import type { Tone } from './tone.ts';

  const {
    module,
    done,
    tone = 'here',
    numbers = false,
  }: {
    module: ModuleInfo;
    /** Пройдено уроков. */
    done: number;
    tone?: Tone;
    /** Подписать проекты. */
    numbers?: boolean;
  } = $props();

  const parts = $derived.by(() => {
    let from = 0;
    return module.projects.map(({ id, lessons }) => {
      const part = { id, size: lessons.length, from };
      from += lessons.length;
      return part;
    });
  });
  const total = $derived(parts.reduce((sum, { size }) => sum + size, 0));
  const at = $derived(done >= total ? 100 : ((done + 0.5) / total) * 100);
</script>

<span class={['mini', tone, { numbers }]} style:--at="{at}%" aria-hidden="true">
  <span class="line">
    {#each parts as part, index (part.id)}
      <span class="part" style:flex-grow={part.size}>
        <span class="fill" style:width="{Math.min(1, Math.max(0, (done + 0.5 - part.from) / part.size)) * 100}%"></span>
        {#if numbers}<span class={['number', { in: done >= part.from && done < part.from + part.size, spare: index > 8 && index % 2 === 1 }]}>{index + 1}</span>{/if}
      </span>
    {/each}
  </span>
  <span class="dot"></span>
</span>

<style>
  .mini {
    display: block;
    position: relative;
    height: 0.875rem;
  }

  .line {
    display: flex;
    gap: 2px;
    position: absolute;
    inset: 0.25rem 0 auto;
  }

  .part {
    position: relative;
    flex-basis: 0;
    height: 0.375rem;
    background: var(--road);
  }

  .part:first-child {
    border-radius: 0.1875rem 0 0 0.1875rem;
    overflow: visible;
  }

  .part:last-child {
    border-radius: 0 0.1875rem 0.1875rem 0;
  }

  .fill {
    position: absolute;
    inset: 0 auto 0 0;
    border-radius: inherit;
    background: var(--done);
  }

  .dot {
    position: absolute;
    top: 0;
    left: clamp(0.4375rem, var(--at), calc(100% - 0.4375rem));
    width: 0.875rem;
    height: 0.875rem;
    border: 0.125rem solid var(--sheet);
    border-radius: 50%;
    background: var(--done);
    transform: translateX(-50%);
  }

  .here .dot {
    background: var(--here);
  }

  .rest .dot {
    background: var(--rest);
  }

  .wait .dot {
    background: var(--wait);
  }

  .stop .dot {
    background: var(--stop);
  }

  .plain .dot {
    background: var(--stop-ahead);
  }

  .numbers {
    height: 2.25rem;

    & .line {
      top: 0.3125rem;
    }

    & .part {
      height: 0.625rem;
    }

    & .dot {
      width: 1.25rem;
      height: 1.25rem;
      border-width: 0.1875rem;
    }
  }

  .number {
    position: absolute;
    top: 0.9375rem;
    left: 50%;
    color: var(--muted);
    font-family: var(--font-sign);
    font-size: 0.875rem;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    line-height: 1;
    transform: translateX(-50%);
  }

  /* Короткие проекты в конце стоят тесно: подписан каждый второй. */
  .spare:not(.in) {
    display: none;
  }

  .number.in {
    color: var(--ink);
    font-weight: 800;
  }
</style>
