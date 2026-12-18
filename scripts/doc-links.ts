/**
 * Проверка ссылок документов и комментариев кода: относительные ссылки
 * Markdown, пути репо в обратных кавычках, пути репо и `@see ./…` в
 * комментариях `.ts`/`.js`, раздел «…» сразу после пути к листу — есть ли
 * такой заголовок или поле шапки (`**Поле:**` до первого `##`). `dmg-core docs --check` видит только ссылки документов,
 * достижимых от входов; этот сканер ловит и недостижимые файлы, пути в
 * кавычках и в коде. Якоря не проверяются. Запуск — `bun run docs:links`.
 * @see ./doc-links.test.ts
 */

import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, posix } from 'node:path';
import type { DocFile } from './doc-links.types';

/** Ссылка `](цель)`; необязательный заголовок после пробела отбрасывается. */
const INLINE_LINK = /\]\(\s*<?([^)\s>]+)>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g;
/** Определение `[id]: цель` в начале строки; сноска `[^id]:` — не ссылка. */
const REF_LINK = /^\s{0,3}\[(?!\^)[^\]]+\]:\s*<?([^\s>]+)>?/;
const CODE_SPAN = /`([^`\n]+)`/g;
const EXTERNAL = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;
/** Корни репо, с которых начинается путь в кавычках и в комментарии кода. */
const ROOT_NAMES =
  '(?:docs|roadmap|scripts|platform|runners|frontend|backend|\\.dmg|conductor|process|\\.agents-core|\\.claude|\\.pi)';
const REPO_ROOTS = new RegExp(`^${ROOT_NAMES}/`);
/**
 * Корней больше нет: каталоги старого процесса удалены 2026-12-12 (тег `v0.17.2`),
 * `roadmap` перенесён в `docs/roadmap/` (раскладка § 9, 2026-12-12). Имя каталога
 * в тексте — описание перехода, путь внутрь — битая ссылка.
 */
const REMOVED_ROOTS = new Set([
  'roadmap',
  'conductor',
  'process',
  '.agents-core',
  '.claude',
  '.pi',
]);
const ROOT_FILES = new Set([
  'AGENTS.md',
  'README.md',
  'llms.txt',
  'CHANGELOG.md',
  'package.json',
]);
/**
 * Шаблоны и заглушки вместо реального пути; NN и XXX — отдельным токеном;
 * `\` — регулярка-признак (`scripts/x\.ts`), а не путь.
 */
const TEMPLATE = /[*<>{}…\\]|(?<![A-Za-z0-9])(?:NN|XXX)(?![A-Za-z0-9])/;
/** Суффикс `:строка`, `:строка-строка`, `:строка:колонка`. */
const LINE_SUFFIX = /(?::\d+(?:[-,]\d+)*)+$/;
/** Символы пути в комментарии кода: до пробела, кавычки, скобки, запятой, `?`, `!`. */
const PATH_CHARS = `[^\\s\`'"()[\\],;«»?!]`;
/**
 * Путь в комментарии кода: от корня репо (не продолжение чужого пути —
 * `node_modules/…/docs/`, `~/.claude/`, `DB_DIR=./data` — и не часть слова)
 * или относительный после `@see`.
 */
const CODE_PATH = new RegExp(
  `(?<![\\w./~@=-])(${ROOT_NAMES}/${PATH_CHARS}*)|@see\\s+((?:\\.\\.?/)+${PATH_CHARS}+)`,
  'g',
);
/** Комментарий с начала строки: `//`, `/*` или строка блока `*`. */
const LINE_COMMENT = /^\s*(?:\/\/|\/\*|\*)/;
/** Комментарий после кода: `//` после пробела. */
const TAIL_COMMENT = /\s\/\/(?=\s|$)/g;
/** Раздел сразу после пути: `, «Раздел»`; одна вложенная пара «» внутри. */
const SECTION = /^,?\s*«((?:[^«»]|«[^«»]*»)+)»/;
/** Поле шапки листа: строка `**Поле:** …`; имя — раздел до первого `##`. */
const HEADER_FIELD = /^\*\*([^*]+?):\*\*/;
/** Ограда блока кода; отступ любой — блоки бывают внутри пунктов списка. */
const FENCE = /^\s*(`{3,}|~{3,})/;
/**
 * История: пути в кавычках — состояние на момент записи (треки, работы `work/`, реестр
 * решений, разовые отчёты); проверяются только ссылки. Планы `docs/roadmap/` — живые:
 * будущий путь помечается `(будет)` сразу после кавычек (`FUTURE`), путь другого
 * репо пишется формой `node_modules/<пакет>/…`.
 */
const HISTORY = /^(work\/|docs\/decisions\.md$|docs\/research\/)/;
/** Метка будущего пути сразу после закрывающей кавычки. */
const FUTURE = /^\s*\(будет\)/;

export class DocLinkChecker {
  /** Пути, которые репо не содержит; префикс → причина. */
  static readonly ALLOWED: Readonly<Record<string, string>> = {
    'data/': 'данные проекта вне git',
  };

  /**
   * Файлы под проверку: `*.md` и `llms.txt` без архива, производных, данных,
   * скачанного w3school и доставленных из пакетов `dmg-*` (там `docs/` —
   * документация пакета).
   */
  static isChecked(path: string): boolean {
    return (
      /(\.md$|(^|\/)llms\.txt$)/.test(path) &&
      !/^(node_modules\/|data\/|authoring\/w3school\/|docs\/state\/)/.test(
        path,
      ) &&
      path !== 'CHANGELOG.md'
    );
  }

  /**
   * Код, комментарии которого проверяются: `.ts`, `.tsx`, `.js`, `.mjs` вне
   * тех же исключений и вне истории (`work/`, `docs/research/`).
   */
  static isCode(path: string): boolean {
    return (
      /\.(?:ts|tsx|js|mjs)$/.test(path) &&
      !/^(node_modules\/|data\/|authoring\/w3school\/|docs\/state\/|work\/|docs\/research\/)/.test(
        path,
      )
    );
  }

  /**
   * @param exists — путь от корня репо существует (файл или каталог).
   * @param read — текст листа по пути от корня или `null`: без текста раздел не сверяется.
   */
  constructor(
    private readonly exists: (path: string) => boolean,
    private readonly read: (path: string) => string | null = () => null,
  ) {}

  /** Строки нарушений `<файл>:<строка>: <путь> — <причина>`. */
  check(files: readonly DocFile[]): string[] {
    return files.flatMap((file) =>
      DocLinkChecker.isCode(file.path)
        ? this.codeLines(file)
        : this.fileLines(file),
    );
  }

  /** Пути и разделы в комментариях кода. */
  private codeLines(file: DocFile): string[] {
    const lines: string[] = [];
    file.text.split('\n').forEach((text, i) => {
      const comment = DocLinkChecker.comment(text);
      if (comment === null) return;
      for (const m of comment.matchAll(CODE_PATH)) {
        const raw = m[1] ?? m[2] ?? '';
        if (TEMPLATE.test(raw)) continue;
        const path = DocLinkChecker.codePath(file.path, raw);
        const at = `${file.path}:${i + 1}: `;
        if (this.missing(path)) {
          lines.push(`${at}${path} — путь не найден`);
          continue;
        }
        const tail = comment
          .slice((m.index ?? 0) + m[0].length)
          .replace(/^[`.]?\)?/, '');
        const section = this.absentSection(path, tail);
        if (section !== null)
          lines.push(`${at}${path} «${section}» — раздела нет`);
      }
    });
    return lines;
  }

  /**
   * Комментарий строки кода; `//` внутри строкового литерала (нечётное число
   * кавычек одного вида перед ним) — не комментарий. `null` — комментария нет.
   */
  private static comment(text: string): string | null {
    if (LINE_COMMENT.test(text)) return text;
    for (const m of text.matchAll(TAIL_COMMENT)) {
      const before = text.slice(0, m.index);
      const open = ["'", '"', '`'].some(
        (q) => before.split(q).length % 2 === 0,
      );
      if (!open) return text.slice(m.index);
    }
    return null;
  }

  /** Путь от корня из токена комментария: без хвоста пунктуации и `:строка`. */
  private static codePath(from: string, raw: string): string {
    const bare = raw
      .replace(/[#].*$/, '')
      .replace(/[.:]+$/, '')
      .replace(LINE_SUFFIX, '');
    return /^\.\.?\//.test(bare)
      ? posix.normalize(posix.join(dirname(from), bare))
      : posix.normalize(bare);
  }

  /**
   * Раздел «…» сразу после пути к листу, которого нет среди его заголовков
   * и среди полей шапки (строки `**Поле:** …` до первого заголовка `##`);
   * `null` — раздела после пути нет, он найден или текста листа нет.
   */
  private absentSection(path: string, tail: string): string | null {
    const section = SECTION.exec(tail)?.[1];
    if (section === undefined || !path.endsWith('.md')) return null;
    const text = this.read(path.replace(/\/$/, ''));
    if (text === null) return null;
    const want = DocLinkChecker.plain(section);
    const lines = text.split('\n');
    const firstH2 = lines.findIndex((line) => /^##\s/.test(line));
    const header = firstH2 === -1 ? lines : lines.slice(0, firstH2);
    const fields = header
      .map((line) => HEADER_FIELD.exec(line)?.[1])
      .filter((name): name is string => name !== undefined);
    const heads = lines
      .filter((line) => /^#{1,6}\s/.test(line))
      .map((line) => DocLinkChecker.plain(line.replace(/^#+\s*/, '')));
    const found = [
      ...fields.map((name) => DocLinkChecker.plain(name)),
      ...heads,
    ].some(
      (head) =>
        head === want ||
        (head.startsWith(want) && /^[\s:—(.,]/.test(head.slice(want.length))),
    );
    return found ? null : section;
  }

  /**
   * Текст заголовка без номера (`2.`, `3.1`), ссылок Markdown, обратных
   * кавычек и якоря `{#…}`.
   */
  private static plain(text: string): string {
    return text
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/`/g, '')
      .replace(/\s*\{#[^}]*\}\s*$/, '')
      .trim()
      .replace(/^\d+(?:\.\d+)*\.?\s+/, '');
  }

  private fileLines(file: DocFile): string[] {
    const quoted = !HISTORY.test(file.path);
    const lines: string[] = [];
    let fence: string | null = null;
    file.text.split('\n').forEach((text, i) => {
      const mark = FENCE.exec(text)?.[1];
      if (mark !== undefined) {
        if (fence === null) fence = mark;
        else if (mark[0] === fence[0] && mark.length >= fence.length) {
          fence = null;
        }
        return;
      }
      if (fence !== null) return;
      const spans = [...text.matchAll(CODE_SPAN)]
        .filter((m) => !FUTURE.test(text.slice((m.index ?? 0) + m[0].length)))
        .map((m) => m[1] ?? '');
      const prose = text.replace(CODE_SPAN, (m) => ' '.repeat(m.length));
      const found = [
        ...this.links(file.path, prose),
        ...(quoted ? this.quotes(spans) : []),
      ].map((path) => `${path} — путь не найден`);
      if (quoted) found.push(...this.sections(file.path, text, prose));
      for (const entry of found) lines.push(`${file.path}:${i + 1}: ${entry}`);
    });
    return lines;
  }

  /** Разделы «…» после пути в кавычках или ссылки, которых нет в листе. */
  private sections(from: string, text: string, prose: string): string[] {
    const targets: { path: string; end: number }[] = [];
    for (const m of text.matchAll(CODE_SPAN)) {
      const path = DocLinkChecker.spanPath(m[1] ?? '');
      if (path !== null)
        targets.push({ path, end: (m.index ?? 0) + m[0].length });
    }
    for (const m of prose.matchAll(INLINE_LINK)) {
      const path = DocLinkChecker.linkPath(from, m[1] ?? '');
      if (path !== null)
        targets.push({ path, end: (m.index ?? 0) + m[0].length });
    }
    return targets.flatMap(({ path, end }) => {
      if (this.missing(path)) return [];
      const section = this.absentSection(path, text.slice(end));
      return section === null ? [] : [`${path} «${section}» — раздела нет`];
    });
  }

  /** Разрешённые пути битых относительных ссылок строки. */
  private links(from: string, text: string): string[] {
    const targets = [...text.matchAll(INLINE_LINK)].map((m) => m[1] ?? '');
    const ref = REF_LINK.exec(text)?.[1];
    if (ref !== undefined) targets.push(ref);
    return targets.flatMap((target) => {
      const path = DocLinkChecker.linkPath(from, target);
      return path !== null && this.missing(path) ? [path] : [];
    });
  }

  /** Путь от корня по цели относительной ссылки; `null` — внешняя, якорь, шаблон. */
  private static linkPath(from: string, target: string): string | null {
    if (EXTERNAL.test(target) || target.startsWith('#')) return null;
    if (TEMPLATE.test(target)) return null;
    const rel = DocLinkChecker.decode(target.replace(/[#?].*$/, ''));
    if (rel === '') return null;
    return posix.normalize(posix.join(dirname(from), rel));
  }

  /** Битые пути репо среди содержимого обратных кавычек. */
  private quotes(spans: readonly string[]): string[] {
    return spans.flatMap((span) => {
      const path = DocLinkChecker.spanPath(span);
      return path !== null && this.missing(path) ? [path] : [];
    });
  }

  /** Путь репо из обратных кавычек; `null` — команда, шаблон или не путь репо. */
  private static spanPath(span: string): string | null {
    if (/\s/.test(span) || TEMPLATE.test(span)) return null;
    const path = posix.normalize(
      span
        .replace(/^\.\//, '')
        .replace(/[#].*$/, '')
        .replace(LINE_SUFFIX, ''),
    );
    return REPO_ROOTS.test(path) || ROOT_FILES.has(path) ? path : null;
  }

  /** Декодирует %-коды; нераспознаваемая последовательность остаётся как есть. */
  private static decode(target: string): string {
    try {
      return decodeURIComponent(target);
    } catch {
      return target;
    }
  }

  private missing(path: string): boolean {
    const bare = path.replace(/\/$/, '');
    if (REMOVED_ROOTS.has(bare)) return false;
    const allowed = Object.keys(DocLinkChecker.ALLOWED).some((prefix) => {
      const base = prefix.replace(/\/$/, '');
      return bare === base || bare.startsWith(`${base}/`);
    });
    return !allowed && !this.exists(bare);
  }
}

if (import.meta.main) {
  const listed = Bun.spawnSync(
    ['git', 'ls-files', '--cached', '--others', '--exclude-standard'],
    { cwd: process.cwd() },
  );
  if (listed.exitCode !== 0) {
    console.error(`git ls-files упал: ${listed.stderr.toString()}`);
    process.exit(1);
  }
  const files = listed.stdout
    .toString()
    .split('\n')
    .filter(
      (path) =>
        path !== '' &&
        (DocLinkChecker.isChecked(path) || DocLinkChecker.isCode(path)) &&
        existsSync(path),
    )
    .map((path) => ({ path, text: readFileSync(path, 'utf8') }));
  const read = (path: string) =>
    existsSync(path) && statSync(path).isFile()
      ? readFileSync(path, 'utf8')
      : null;
  const lines = new DocLinkChecker((path) => existsSync(path), read).check(
    files,
  );
  for (const line of lines) console.error(line);
  console.log(
    lines.length === 0
      ? `Ссылки документов: ${files.length} файлов, нарушений нет`
      : `Ссылки документов: нарушений ${lines.length} в ${files.length} файлах`,
  );
  if (lines.length > 0) process.exit(1);
}
