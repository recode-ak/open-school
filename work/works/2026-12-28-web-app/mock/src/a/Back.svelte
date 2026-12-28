<script lang="ts">
  /** Вверх, к разделу. «Назад» браузера возвращает туда, откуда пришли. */
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import type { RoutePart } from '../shared/route.ts';
  import { hrefTo } from '../shared/router.svelte.ts';

  const { to, title }: { to: RoutePart; title: string } = $props();
</script>

<a
  href={hrefTo(to)}
  class="-ml-3 inline-flex h-12 items-center gap-1 rounded-lg pr-4 pl-2 text-lg font-medium text-muted hover:text-ink"
>
  <ChevronLeft class="size-6" aria-hidden="true" />
  {title}
</a>
