/**
 * Копия текста между фронт-модулями канала (D-OS-20): одинаковый строковый
 * литерал или статический кусок шаблона с подстановкой с кириллицей от 12
 * знаков в двух и более местах из
 * `frontend/<m>/chat/src` и общего пакета фронта `frontend/app/src` (хозяин
 * общих слов чата, D-OS-8) — нарушение. Общий текст живёт у хозяина (`public.ts` модуля) или в
 * `<канал>-kit` (D-UI-120 `dmg-ui`); импорт мимо входа ловит UI-32, копию —
 * этот сканер. Исполняет `arch:check`.
 * @see ./text-copy-scanner.test.ts
 */

import type { SourceFile } from 'dmg-core/arch';
import { TEST_FILE } from './ui-code-scanner';

/** Слой канала фронт-модуля или общий пакет фронта; группа — имя модуля (`app`). */
const ZONE_FILE = /^frontend\/(?:([^/]+)\/chat|(app))\/src\/.+\.ts$/;
/** Строка-комментарий (после отступа `//`, `*`, `/*`): пояснения не текст экрана. */
const COMMENT_LINE = /^\s*(\/\/|\*|\/\*)/;
/** Строка импорта: путь — не текст. */
const IMPORT_LINE = /^\s*(import|export)\b.*\bfrom\s+['"]/;
/** Литерал в кавычках или шаблон без подстановок — в пределах строки. */
const LITERAL =
  /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\$\n]|\\.|\$(?!\{))*)`/g;
/**
 * Края куска у разреза: после подстановки — пробелы, знаки конца и тире
 * («…${left}. Фраза» — фраза без «. »); перед подстановкой — пробелы, тире и
 * открывающие кавычки и скобки (конец фразы «.» и «:» — её часть).
 */
const CUT_START = /^[\s.,:;!?»"')—–-]+/;
const CUT_END = /[\s«"'(—–-]+$/;
/** Текст человека — с кириллицей. */
const CYRILLIC = /[а-яё]/i;
/** Порог длины в знаках: короче — подписи полей и слова, их общность естественна. */
const MIN_LENGTH = 12;

const RULE = 'D-OS-20';
const REASON =
  'общий текст — у хозяина (public.ts модуля) или в <канал>-kit (D-UI-120), не копией';
const SELF = 'scripts/text-copy-scanner.ts';

/** Место текста: файл, строка и модуль. */
type Place = {
  readonly path: string;
  readonly line: number;
  readonly module: string;
};

/** Известная копия: текст и модули, где он сейчас стоит копией. */
export type KnownTextCopy = {
  readonly text: string;
  readonly modules: readonly string[];
};

/**
 * Известные копии. Список непуст — заводится запись долга «копии текстов»
 * (`docs/roadmap/debt/code.md`; сейчас список пуст, записи нет): текст и ровно те модули, где он живёт копией. Текст в другом модуле —
 * нарушение (копия не расползается молча); снятая копия убирается отсюда —
 * иначе нарушение; список пуст — запись долга закрывается (или не заводится).
 */
export const KNOWN_TEXT_COPIES: readonly KnownTextCopy[] = [];

/** Сканер копий текста между фронт-модулями канала. */
export class TextCopyScanner {
  constructor(
    private readonly known: readonly KnownTextCopy[] = KNOWN_TEXT_COPIES,
  ) {}

  /** Строки нарушений `<файл>:<строка>: «текст» — D-OS-20: …`. */
  check(files: readonly SourceFile[]): string[] {
    const places = TextCopyScanner.placesByText(files);
    const lines: string[] = [];
    for (const [text, at] of places) {
      const modules = TextCopyScanner.modulesOf(at);
      if (modules.length < 2) continue;
      const known = this.known.find((copy) => copy.text === text);
      if (known !== undefined && TextCopyScanner.same(known.modules, modules))
        continue;
      const [first] = at;
      if (first === undefined) continue;
      const was =
        known === undefined
          ? ''
          : ` (известна в ${[...known.modules].sort().join(', ')} — поправь KNOWN_TEXT_COPIES и запись долга)`;
      lines.push(
        `${first.path}:${first.line}: «${text}» — ${RULE}: тот же текст в модулях ${modules.join(', ')}${was}; ${REASON}`,
      );
    }
    for (const { text } of this.known) {
      if (TextCopyScanner.modulesOf(places.get(text) ?? []).length >= 2)
        continue;
      lines.push(
        `${SELF}: «${text}» — ${RULE}: известная копия больше не копия — убери из KNOWN_TEXT_COPIES`,
      );
    }
    return lines;
  }

  /**
   * Статические куски шаблонов с подстановкой в строке (D-OS-20, «Признак»):
   * разрез по `${…}`, шаблоны внутри подстановки — тоже; у разреза сняты
   * пробелы и знаки, свободный край — обрезка краёв. Строки в кавычках
   * пропускаются; незакрытый в строке шаблон — не текст.
   */
  private static templatePieces(source: string): string[] {
    const pieces: string[] = [];
    let i = 0;
    while (i < source.length) {
      const c = source[i];
      if (c === "'" || c === '"') i = TextCopyScanner.quoted(source, i);
      else if (c === '`') i = TextCopyScanner.template(source, i, pieces);
      else i++;
    }
    return pieces;
  }

  /** Позиция после строки в кавычках, начатой в `start`. */
  private static quoted(source: string, start: number): number {
    const quote = source[start];
    let i = start + 1;
    while (i < source.length) {
      if (source[i] === '\\') i += 2;
      else if (source[i] === quote) return i + 1;
      else i++;
    }
    return source.length;
  }

  /** Шаблон с `start`: куски закрытого шаблона с подстановкой — в `pieces`; позиция после шаблона. */
  private static template(
    source: string,
    start: number,
    pieces: string[],
  ): number {
    const parts: string[] = [];
    let part = '';
    let i = start + 1;
    while (i < source.length) {
      const c = source[i] ?? '';
      if (c === '\\') {
        part += source.slice(i, i + 2);
        i += 2;
      } else if (c === '`') {
        parts.push(part);
        if (parts.length > 1) pieces.push(...TextCopyScanner.cut(parts));
        return i + 1;
      } else if (c === '$' && source[i + 1] === '{') {
        parts.push(part);
        part = '';
        i = TextCopyScanner.substitution(source, i + 2, pieces);
      } else {
        part += c;
        i++;
      }
    }
    return source.length;
  }

  /** Подстановка с `start` до её `}`: вложенные шаблоны — в `pieces`; позиция после `}`. */
  private static substitution(
    source: string,
    start: number,
    pieces: string[],
  ): number {
    let depth = 1;
    let i = start;
    while (i < source.length) {
      const c = source[i];
      if (c === "'" || c === '"') i = TextCopyScanner.quoted(source, i);
      else if (c === '`') i = TextCopyScanner.template(source, i, pieces);
      else {
        if (c === '{') depth++;
        if (c === '}' && --depth === 0) return i + 1;
        i++;
      }
    }
    return source.length;
  }

  /** Куски шаблона: у разреза сняты пробелы и знаки, свободный край — обрезка. */
  private static cut(parts: readonly string[]): string[] {
    return parts.map((part, i) => {
      const start = i > 0 ? part.replace(CUT_START, '') : part;
      const end = i < parts.length - 1 ? start.replace(CUT_END, '') : start;
      return end.trim();
    });
  }

  /** Модули мест текста — без повторов, по алфавиту. */
  private static modulesOf(at: readonly Place[]): string[] {
    return [...new Set(at.map((place) => place.module))].sort();
  }

  /** Тот же набор модулей. */
  private static same(a: readonly string[], b: readonly string[]): boolean {
    const sorted = [...a].sort();
    return sorted.length === b.length && sorted.every((m, i) => m === b[i]);
  }

  /** Тексты человека в файлах канала модулей: текст → места по порядку файлов. */
  private static placesByText(
    files: readonly SourceFile[],
  ): Map<string, Place[]> {
    const places = new Map<string, Place[]>();
    for (const file of files) {
      const zone = ZONE_FILE.exec(file.path);
      const module = zone?.[1] ?? zone?.[2];
      if (module === undefined || TEST_FILE.test(file.path)) continue;
      file.text.split('\n').forEach((source, i) => {
        if (COMMENT_LINE.test(source) || IMPORT_LINE.test(source)) return;
        const texts = [
          ...[...source.matchAll(LITERAL)].map((match) =>
            (match[1] ?? match[2] ?? match[3] ?? '').trim(),
          ),
          ...TextCopyScanner.templatePieces(source),
        ];
        for (const text of texts) {
          if ([...text].length < MIN_LENGTH || !CYRILLIC.test(text)) continue;
          const at = places.get(text) ?? [];
          at.push({ path: file.path, line: i + 1, module });
          places.set(text, at);
        }
      });
    }
    return places;
  }
}
