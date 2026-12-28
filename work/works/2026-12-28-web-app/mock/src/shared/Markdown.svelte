<script lang="ts">
  import { copyText } from './copy.ts';
  import { renderMarkdown } from './markdown.ts';

  const { source }: { source: string } = $props();

  const html = $derived(renderMarkdown(source));
  let told = $state('');

  /** Кнопки «Скопировать» живут внутри HTML шага, поэтому слушаем снаружи. */
  const copyButtons = (node: HTMLElement) => {
    const onClick = async (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const button = event.target.closest('[data-copy]');
      const code = button?.closest('.code')?.querySelector('code');
      if (!button || !code) return;
      const copied = await copyText(code.textContent ?? '');
      told = copied ? 'Скопировано' : 'Не вышло, выдели сам';
      button.textContent = told;
      button.toggleAttribute('data-copied', copied);
      setTimeout(() => {
        button.textContent = 'Скопировать';
        button.removeAttribute('data-copied');
        told = '';
      }, 2000);
    };
    node.addEventListener('click', onClick);
    return () => node.removeEventListener('click', onClick);
  };
</script>

<div class="prose" {@attach copyButtons}>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- сырой HTML экранирует renderMarkdown -->
  {@html html}
</div>
<p class="sr-only" role="status">{told}</p>
