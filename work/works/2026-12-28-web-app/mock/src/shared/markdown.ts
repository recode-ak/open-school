/**
 * Markdown шага → HTML. Сырой HTML в тексте не исполняется: показывается как
 * текст. Ссылки — только http(s), картинок в курсе нет.
 */
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import css from 'highlight.js/lib/languages/css';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import { Marked, Renderer, type Tokens } from 'marked';

for (const [name, language] of Object.entries({
  bash,
  css,
  javascript,
  json,
  typescript,
  xml,
}))
  hljs.registerLanguage(name, language);

const TITLES: Readonly<Record<string, string>> = {
  bash: 'Консоль',
  css: 'CSS',
  html: 'HTML',
  javascript: 'JavaScript',
  js: 'JavaScript',
  json: 'JSON',
  sh: 'Консоль',
  ts: 'TypeScript',
  typescript: 'TypeScript',
};

const escape = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const base = new Renderer();

const marked = new Marked({
  gfm: true,
  // Термины урока записаны построчно: строка в тексте — строка на экране.
  breaks: true,
  renderer: {
    code({ text, lang }: Tokens.Code) {
      const name = (lang ?? '').trim().split(/\s/)[0] ?? '';
      const html = hljs.getLanguage(name)
        ? hljs.highlight(text, { language: name }).value
        : escape(text);
      return `<figure class="code"><figcaption><span>${TITLES[name] ?? ''}</span><button type="button" class="copy" data-copy>Скопировать</button></figcaption><pre tabindex="0"><code>${html}</code></pre></figure>`;
    },
    table(token: Tokens.Table) {
      return `<div class="wide" tabindex="0">${base.table.call(this, token)}</div>`;
    },
    html({ text }: Tokens.HTML | Tokens.Tag) {
      return escape(text);
    },
    image({ text }: Tokens.Image) {
      return escape(text);
    },
    link({ href, tokens }: Tokens.Link) {
      const text = this.parser.parseInline(tokens);
      return /^https?:\/\//i.test(href)
        ? `<a href="${escape(href)}" target="_blank" rel="noreferrer noopener">${text}</a>`
        : text;
    },
  },
});

export const renderMarkdown = (source: string): string =>
  marked.parse(source, { async: false });
