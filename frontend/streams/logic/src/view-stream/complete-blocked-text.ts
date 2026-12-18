import type { CompletionBlockers } from './complete-blocked-text.types';

/** Предел всплывающего ответа на нажатие (Telegram): знаков UTF-16. */
const LIMIT = 200;
/** Имён в причине — не больше; дальше — числом. */
const MAX_NAMES = 3;

/**
 * Причина «Поток пока не завершить» (SC-4 шаг 2, решение О-2) — одна для
 * отключённой «✅ Завершить» и заметки отказа после нажатия (К-14): кто без
 * итога — имена до трёх, если имя есть у каждого и текст влезает в предел
 * ответа, иначе число; сколько заявок; куда идти. Никто не мешает — причины
 * нет.
 *
 * @see ./complete-blocked-text.test.ts
 */
export class CompleteBlockedText {
  private constructor() {}

  static of(
    { withoutOutcome, requests }: CompletionBlockers,
    names: ReadonlyMap<string, string>,
  ): string | undefined {
    if (withoutOutcome.length === 0) {
      if (requests === 0) return undefined;
      const them = requests === 1 ? 'по ней' : 'по ним';
      return `Поток пока не завершить. Ждёт решения: ${BlockedPlural.requests(requests)} — реши ${them} в «📨 Заявки».`;
    }
    const named = CompleteBlockedText.named(withoutOutcome, names);
    const counted = CompleteBlockedText.text(
      BlockedPlural.students(withoutOutcome.length),
      requests,
    );
    if (named === undefined) return counted;
    const text = CompleteBlockedText.text(named, requests);
    return text.length <= LIMIT ? text : counted;
  }

  /** Имена через запятую — до трёх и только если имя есть у каждого. */
  private static named(
    ids: readonly string[],
    names: ReadonlyMap<string, string>,
  ): string | undefined {
    if (ids.length > MAX_NAMES) return undefined;
    const found = ids.map((id) => names.get(id) ?? '');
    return found.every((name) => name !== '') ? found.join(', ') : undefined;
  }

  private static text(withoutOutcome: string, requests: number): string {
    if (requests === 0) {
      return `Поток пока не завершить. Нет итога: ${withoutOutcome}. Поставь итог каждому — в «👥 Студенты».`;
    }
    const which = requests === 1 ? 'по заявке' : 'по заявкам';
    return `Поток пока не завершить. Нет итога: ${withoutOutcome}. Ждёт решения: ${BlockedPlural.requests(requests)}. Поставь итог каждому в «👥 Студенты» и реши ${which} в «📨 Заявки».`;
  }
}

/**
 * Склонение чисел причины (образец — `SessionPlural` «Моей учёбы»): форму
 * решают две последние цифры — 11–14 — множественное, иначе последняя — 1,
 * 2–4, 0 и 5–9.
 */
class BlockedPlural {
  private constructor() {}

  /** «1 студент», «2 студента», «5 студентов». */
  static students(count: number): string {
    return `${count} ${BlockedPlural.form(count, ['студент', 'студента', 'студентов'])}`;
  }

  /** «1 заявка», «2 заявки», «5 заявок». */
  static requests(count: number): string {
    return `${count} ${BlockedPlural.form(count, ['заявка', 'заявки', 'заявок'])}`;
  }

  private static form(
    count: number,
    forms: readonly [string, string, string],
  ): string {
    const tail = Math.abs(count) % 100;
    if (tail > 10 && tail < 20) return forms[2];
    const last = tail % 10;
    if (last === 1) return forms[0];
    if (last >= 2 && last <= 4) return forms[1];
    return forms[2];
  }
}
