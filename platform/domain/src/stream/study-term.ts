import * as v from 'valibot';
import type { TermBounds } from './study-term.types';

const DAYS_IN_WEEK = 7;
/** Число до трёх цифр и единица: `d` — дни, `w` — недели. */
const TERM_FORMAT = /^(\d{1,3})([dw])$/;

/**
 * Срок, который человек пишет сообщением: `5d` — пять дней, `2w` — две
 * недели. Один разбор на «Оставить» и срок потока — границы у каждого свои.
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

/** Срок «Оставить»: от одного дня до восьми недель (spec К-4). */
export const KEEP_TERM: TermBounds = { min: 1, max: 56 };

/**
 * Срок «Оставить» во входе: строка `Nd`/`Nw` в границах `KEEP_TERM`.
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
