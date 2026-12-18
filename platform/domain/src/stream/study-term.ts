import * as v from 'valibot';
import type { TermBounds } from './study-term.types';

const DAYS_IN_WEEK = 7;
/** Число до трёх цифр и единица: `d` — дни, `w` — недели. */
const TERM_FORMAT = /^(\d{1,3})([dw])$/;

/**
 * Срок, который человек пишет сообщением: `5d` — пять дней, `2w` — две
 * недели. Один разбор на «Напомнить позже», паузу и срок потока — границы у
 * каждого свои.
 */
export class StudyTerm {
  private constructor() {}

  /**
   * Дни срока: края строки обрезаются, регистр не важен, недели — × 7;
   * формат не тот или дни вне границ (включительно) — `undefined`.
   */
  static days(text: string, bounds: TermBounds): number | undefined {
    const match = TERM_FORMAT.exec(text.trim().toLowerCase());
    if (match === null) return undefined;
    const [, count, unit] = match;
    const days = Number(count) * (unit === 'w' ? DAYS_IN_WEEK : 1);
    return days >= bounds.min && days <= bounds.max ? days : undefined;
  }
}

/** Срок «Напомнить позже»: от одного дня до восьми недель (spec К-4). */
export const KEEP_TERM: TermBounds = { min: 1, max: 56 };

/**
 * Дни готовых сроков «Напомнить позже» — кнопки «Через неделю» (`1w`) и
 * «Через две недели» (`2w`); их моменты отдаёт чтение (`StudentAr.keepEnds`).
 */
export const KEEP_PRESET_DAYS = { week: 7, twoWeeks: 14 } as const;

/**
 * Срок «Напомнить позже» во входе: строка `Nd`/`Nw` в границах `KEEP_TERM`.
 * Описание — до проверки: JSON Schema графа преобразований не переводит.
 */
export const KeepTermVo = v.pipe(
  v.string(),
  v.description(
    'Через сколько напомнить ментору: 5d — пять дней, 2w — две недели; от 1d до 8w',
  ),
  v.check(
    (text) => StudyTerm.days(text, KEEP_TERM) !== undefined,
    'Срок — число и буква: 5d — пять дней, 2w — две недели; от 1d до 8w',
  ),
);

/** Срок паузы в учёбе: от одного дня до 90; остаток за поток — правило записи. */
export const PAUSE_TERM: TermBounds = { min: 1, max: 90 };

/**
 * Срок паузы во входе: строка `Nd`/`Nw` в границах `PAUSE_TERM`. Остаток за
 * поток проверяет запись (`PAUSE_TOO_LONG`): схема держит только форму.
 * Текст отказа не повторяет введённое.
 */
export const PauseTermVo = v.pipe(
  v.string(),
  v.description('Срок паузы: 1w — неделя, 10d — десять дней; от 1d до 90d'),
  v.check(
    (text) => StudyTerm.days(text, PAUSE_TERM) !== undefined,
    'Срок — число и буква: 1w — неделя, 10d — десять дней; от 1d до 90d',
  ),
);

/** Срок без занятий у потока без своего срока (spec К-12). */
export const DEFAULT_IDLE_TERM_DAYS = 30;

/** Срок без занятий потока: от 10 дней до 90 (spec § 6). */
export const STREAM_IDLE_TERM: TermBounds = { min: 10, max: 90 };

/**
 * Срок без занятий во входе правки потока: строка `Nd`/`Nw` в границах
 * `STREAM_IDLE_TERM`. Границы — у входа, не у хранения: сужение границ не
 * сломает чтение лежащих потоков.
 */
export const StreamIdleTermVo = v.pipe(
  v.string(),
  v.description(
    'Срок без занятий: 30d — тридцать дней, 4w — четыре недели; от 10d до 90d',
  ),
  v.check(
    (text) => StudyTerm.days(text, STREAM_IDLE_TERM) !== undefined,
    'Срок — число и буква: 30d — тридцать дней, 4w — четыре недели; от 10d до 90d',
  ),
);
