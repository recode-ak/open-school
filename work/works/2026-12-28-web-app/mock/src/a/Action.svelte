<script lang="ts">
  /** Главное действие экрана. Одно на экран, единственное место цвета. */
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  const {
    children,
    busy = false,
    class: extra = '',
    ...rest
  }: HTMLButtonAttributes & { children: Snippet; busy?: boolean } = $props();
</script>

<button
  type="button"
  aria-busy={busy}
  class={[
    'flex h-16 items-center justify-center gap-3 rounded-2xl bg-action px-8 text-xl font-semibold text-action-ink transition-[background-color,scale] hover:bg-action-hover active:scale-[0.985]',
    extra,
  ]}
  {...rest}
>
  {@render children()}
</button>
