<script lang="ts">
  /** Ход урока: сделанное — чернилами, текущий шаг — светом, дальше — пусто. */
  import { markOf } from '../shared/facts.ts';

  const {
    total,
    current,
    thin = false,
  }: {
    total: number;
    /** Место текущего шага в уроке, с нуля; `null` — урок пройден. */
    current: number | null;
    thin?: boolean;
  } = $props();
</script>

<div class={['flex w-full', thin ? 'gap-0.5' : 'gap-1']} aria-hidden="true">
  {#each { length: total }, position (position)}
    {const mark = $derived(markOf(position, current))}
    <span
      class={[
        'flex-1 transition-colors duration-300',
        thin ? 'h-1' : 'h-2 rounded-full',
        mark === 'done' && 'bg-ink',
        mark === 'current' && 'bg-action',
        mark === 'ahead' && 'bg-line',
      ]}
    ></span>
  {/each}
</div>
