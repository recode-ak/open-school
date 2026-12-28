<script lang="ts">
  /**
   * Равный выбор: крупно, но без цвета действия — школа никуда не подталкивает.
   */
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  const {
    children,
    busy = false,
    href,
    class: extra = '',
    ...rest
  }: HTMLButtonAttributes & {
    children: Snippet;
    busy?: boolean;
    href?: string;
  } = $props();

  const look =
    'flex min-h-16 items-center justify-center rounded-2xl border-2 border-ink px-8 text-xl font-semibold transition-[background-color,scale] hover:bg-surface active:scale-[0.985]';
</script>

{#if href}
  <a {href} class={[look, extra]}>{@render children()}</a>
{:else}
  <button type="button" aria-busy={busy} class={[look, extra]} {...rest}>
    {@render children()}
  </button>
{/if}
