/**
 * Литерал снимка в тесте (D-OS-22, Б-20, TST-08): строковый литерал с
 * кириллицей от 12 знаков в `expect(…)` (вызов и цепочка матчеров) теста бота,
 * канала модуля, общего пакета фронта или кода вклада и уведомления в логике
 * модуля, дословно найденный в `.snap` своего пакета или снимков бота, —
 * нарушение: точный текст держит снимок. Литерал, который тот же файл пишет вне
 * `expect` и не в имени теста (эхо входа), — не нарушение.
 * Известные — храповик `KNOWN_SNAPSHOT_LITERALS`. Исполняет `arch:check`.
 * @see ./snapshot-literal-scanner.test.ts
 */

import type { SourceFile } from 'dmg-core/arch';

/**
 * Тесты зоны: бот, канал модуля фронта, общий пакет фронта; в логике модуля —
 * тесты кода вклада и уведомления (`*.pcode.test.ts`, `*.ncode.test.ts`).
 * Тесты кода экрана (`*.scode.test.ts`) — вне зоны: снимок строится по данным
 * примеров, а не загрузки кода экрана; литералы там — в основном имена мира
 * (D-OS-22).
 */
const ZONE_TEST =
  /^(?:runners\/bot\/.+|frontend\/[^/]+\/chat\/src\/.+|frontend\/app\/src\/.+)\.test\.ts$|^frontend\/[^/]+\/logic\/src\/.+\.(?:pcode|ncode)\.test\.ts$/;
/** Пакет файла — путь до `src/` или `tests/`. */
const PACKAGE = /^(.+?\/)(?:src|tests)\//;
/** Снимки бота — источник для всей зоны: в них экраны всех модулей. */
const BOT_SNAPSHOTS = 'runners/bot/src/ui/__snapshots__/';
/** Строка-комментарий (после отступа `//`, `*`, `/*`). */
const COMMENT_LINE = /^\s*(\/\/|\*|\/\*)/;
/** Литерал в кавычках или шаблон без подстановок — в пределах строки. */
const LITERAL =
  /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\$\n]|\\.|\$(?!\{))*)`/g;
/**
 * Имя теста: литерал первым аргументом `test`, `it`, `describe` (и
 * `.only`/`.skip`/`.todo`) или вызова после `.each(…)` — не вход, эхом не
 * считается.
 */
const TEST_TITLE =
  /(?:\b(?:test|it|describe)(?:\.(?:only|skip|todo))?|\))\s*\(\s*('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`)/g;
/** Начало проверки. */
const EXPECT = /\bexpect\s*\(/g;
const CYRILLIC = /[а-яё]/i;
/** Порог — как у копий текста (D-OS-20). */
const MIN_LENGTH = 12;

const RULE = 'D-OS-22';
const REASON =
  'точный текст держит снимок (Б-20) — проверь смысл (вид варианта, наличие), а не литерал';
const SELF = 'scripts/snapshot-literal-scanner.ts';

/** Найденный литерал: строка файла и текст. */
type Hit = { readonly line: number; readonly text: string };

/**
 * Известные литералы снимка: файл → число. Первый прогон (184 в 40 файлах)
 * разобран 2026-12-13 (`work/archive/2026-12-13-snapshot-literals`); тест
 * вклада «Учёба стоит» — с расширения зоны на логику модуля 2026-12-18,
 * T-DEBT-31. Список только сокращается: рост и новый файл — нарушение.
 */
export const KNOWN_SNAPSHOT_LITERALS: Readonly<Record<string, number>> = {
  'frontend/learning/logic/src/resume-study/study-stalled-task.pcode.test.ts': 3,
};

/** Сканер литералов снимка в тестах. */
export class SnapshotLiteralScanner {
  constructor(
    private readonly known: Readonly<
      Record<string, number>
    > = KNOWN_SNAPSHOT_LITERALS,
  ) {}

  /** Строки нарушений `<файл>:<строка>: «текст» — D-OS-22: …`. */
  check(
    tests: readonly SourceFile[],
    snapshots: readonly SourceFile[],
  ): string[] {
    const snaps = snapshots.map((snap) => ({
      path: snap.path,
      text: SnapshotLiteralScanner.unescapeSnap(snap.text),
    }));
    const lines: string[] = [];
    const seen = new Set<string>();
    for (const test of tests) {
      if (!ZONE_TEST.test(test.path)) continue;
      const pkg = PACKAGE.exec(test.path)?.[1] ?? '';
      const sources = snaps
        .filter(
          (snap) =>
            snap.path.startsWith(BOT_SNAPSHOTS) || snap.path.startsWith(pkg),
        )
        .map((snap) => snap.text);
      const hits = SnapshotLiteralScanner.hits(test.text, sources);
      if (hits.length === 0) continue;
      seen.add(test.path);
      const allowed = this.known[test.path] ?? 0;
      if (hits.length > allowed) {
        for (const hit of hits) {
          lines.push(
            `${test.path}:${hit.line}: «${hit.text}» — ${RULE}: литерал снимка в expect (в файле ${hits.length}, известно ${allowed}); ${REASON}`,
          );
        }
      } else if (hits.length < allowed) {
        lines.push(
          SnapshotLiteralScanner.shrink(test.path, hits.length, allowed),
        );
      }
    }
    for (const [path, allowed] of Object.entries(this.known)) {
      if (!seen.has(path))
        lines.push(SnapshotLiteralScanner.shrink(path, 0, allowed));
    }
    return lines;
  }

  private static shrink(path: string, found: number, allowed: number): string {
    return `${SELF}: ${path} — ${RULE}: литералов снимка ${found}, известно ${allowed} — сократи KNOWN_SNAPSHOT_LITERALS`;
  }

  /** Литералы в `expect`, найденные в снимках, кроме эха входа. */
  private static hits(source: string, snaps: readonly string[]): Hit[] {
    const code = SnapshotLiteralScanner.withoutComments(source);
    const spans = SnapshotLiteralScanner.expectSpans(code);
    const outside = spans
      .reduceRight(
        (text, [from, to]) =>
          text.slice(0, from) + ' '.repeat(to - from) + text.slice(to),
        code,
      )
      .replace(TEST_TITLE, (title, literal: string) =>
        title.replace(literal, ''),
      );
    const hits: Hit[] = [];
    for (const [from, to] of spans) {
      for (const match of code.slice(from, to).matchAll(LITERAL)) {
        const raw = match[1] ?? match[2] ?? match[3] ?? '';
        const text = SnapshotLiteralScanner.unescapeLiteral(raw);
        if ([...text].length < MIN_LENGTH || !CYRILLIC.test(text)) continue;
        if (!snaps.some((snap) => snap.includes(text))) continue;
        if (outside.includes(raw)) continue;
        const at = from + (match.index ?? 0);
        hits.push({ line: code.slice(0, at).split('\n').length, text });
      }
    }
    return hits;
  }

  /** Строки-комментарии заменены пустыми: номера строк сохраняются. */
  private static withoutComments(source: string): string {
    return source
      .split('\n')
      .map((line) => (COMMENT_LINE.test(line) ? '' : line))
      .join('\n');
  }

  /** Отрезки `expect(…)` с цепочкой `.матчер(…)` / `.not` до конца выражения. */
  private static expectSpans(code: string): (readonly [number, number])[] {
    const spans: (readonly [number, number])[] = [];
    let after = 0;
    for (const match of code.matchAll(EXPECT)) {
      const from = match.index ?? 0;
      if (from < after) continue;
      let at = SnapshotLiteralScanner.closing(code, from + match[0].length);
      for (;;) {
        const chain = /^\s*\.\s*[A-Za-z_$][\w$]*/.exec(code.slice(at));
        if (chain === null) break;
        at += chain[0].length;
        const call = /^\s*\(/.exec(code.slice(at));
        if (call !== null)
          at = SnapshotLiteralScanner.closing(code, at + call[0].length);
      }
      spans.push([from, at]);
      after = at;
    }
    return spans;
  }

  /**
   * Позиция после скобки, закрывающей открытую до `start`; строки и шаблоны
   * (с подстановками) пропускаются. Нет закрывающей — конец текста.
   */
  private static closing(code: string, start: number): number {
    let depth = 1;
    let i = start;
    while (i < code.length) {
      const c = code[i];
      if (c === "'" || c === '"' || c === '`') {
        i = SnapshotLiteralScanner.stringEnd(code, i);
        continue;
      }
      if (c === '(' || c === '{' || c === '[') depth++;
      if (c === ')' || c === '}' || c === ']') depth--;
      i++;
      if (depth === 0) return i;
    }
    return code.length;
  }

  /** Позиция после строки или шаблона, начатого в `start`. */
  private static stringEnd(code: string, start: number): number {
    const quote = code[start];
    let i = start + 1;
    while (i < code.length) {
      const c = code[i];
      if (c === '\\') {
        i += 2;
        continue;
      }
      if (c === quote) return i + 1;
      if (quote === '`' && c === '$' && code[i + 1] === '{') {
        i = SnapshotLiteralScanner.closing(code, i + 2);
        continue;
      }
      if (quote !== '`' && c === '\n') return i;
      i++;
    }
    return code.length;
  }

  /** Текст литерала: экраны частых последовательностей сняты. */
  private static unescapeLiteral(raw: string): string {
    return raw.replace(/\\(.)/g, (_, c: string) => (c === 'n' ? '\n' : c));
  }

  /** Текст снимка Bun: экраны `` \` ``, `\${`, `\\` сняты. */
  private static unescapeSnap(text: string): string {
    return text.replace(/\\([`$\\])/g, '$1');
  }
}
