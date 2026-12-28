<script lang="ts">
  /** Главное действие экрана. Одно на экран, единственное место цвета. */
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
    /** Действие — переход: ссылка, которую можно открыть рядом. */
    href?: string;
  } = $props();

  const look =
    'flex h-16 items-center justify-center gap-3 rounded-2xl bg-action px-8 text-xl font-semibold text-action-ink transition-[background-color,scale] hover:bg-action-hover active:scale-[0.985]';
</script>

{#if href}
  <a {href} class={[look, extra]}>{@render children()}</a>
{:else}
  <button type="button" aria-busy={busy} class={[look, extra]} {...rest}>
    {@render children()}
  </button>
{/if}
