import type { StudyRecordStateName } from '@o-scl/ui';
import { ModuleOutcomeWords } from './module-outcome-words';

/** Положение учёбы из данных экрана. */
export type StudyStatusData = {
  readonly kind:
    | 'onTrack'
    | 'pause'
    | 'slowPace'
    | 'longPause'
    | 'awaitsOutcome';
  readonly days?: number;
};

/** Итог — подписи по словарю домена (`stream.md` §5). */
const END_LINES: Readonly<Partial<Record<StudyRecordStateName, string>>> = {
  advanced: `✅ Модуль ${ModuleOutcomeWords.of('advanced')}`,
  notAdvanced: `🟡 Модуль ${ModuleOutcomeWords.of('not_advanced')}`,
  unfinished: `❌ Модуль ${ModuleOutcomeWords.of('unfinished')}`,
};

/** Строка выбывшего без причины: запись без признаков ухода. */
const LEFT_LINE = '🚪 Ушёл из потока';

/** Часов в сутках. */
const DAY_HOURS = 24;

/**
 * Тексты строк состояния записи, положения учёбы и последнего занятия. Что
 * показывать, решает код экрана; здесь только слова и формат дней и часов.
 */
export class StudyStatusLines {
  private constructor() {}

  /** Строки в порядке показа; для записи без статуса и итога — пустой список. */
  static of(
    state: StudyRecordStateName,
    status: StudyStatusData | undefined,
    lastActivity: { readonly hours: number } | undefined,
    signs: readonly string[],
  ): string[] {
    const end =
      state === 'left' ? StudyStatusLines.left(signs) : END_LINES[state];
    const lines = end === undefined ? [] : [end];
    if (status !== undefined) lines.push(StudyStatusLines.status(status));
    if (lastActivity !== undefined) {
      lines.push(StudyStatusLines.lastSession(lastActivity.hours));
    }
    return lines;
  }

  /**
   * Значение строки «Статус»: итог или причина ухода — как в `of`; живая запись —
   * «идёт учёба», «ждёт старта» или «ждёт итога»; заявки и отказы статуса не
   * имеют.
   */
  static headline(
    state: StudyRecordStateName,
    signs: readonly string[],
  ): string | undefined {
    if (state === 'left') return StudyStatusLines.left(signs);
    if (state === 'studying') return '📚 идёт учёба';
    if (state === 'waiting') return '⏳ ждёт старта потока';
    if (state === 'programDone') return '⏳ программа пройдена, ждёт итога';
    return END_LINES[state];
  }

  /**
   * Строки положения и последнего занятия без итога: он назван в `headline`,
   * поэтому «ждёт итога» здесь не повторяется.
   */
  static details(
    status: StudyStatusData | undefined,
    lastActivity: { readonly hours: number } | undefined,
  ): string[] {
    const shown = status?.kind === 'awaitsOutcome' ? undefined : status;
    return StudyStatusLines.of('studying', shown, lastActivity, []);
  }

  /** Причина ухода по признакам исхода; «не начинал» сильнее причины, нет признаков — без причины. */
  private static left(signs: readonly string[]): string {
    if (signs.includes('never_started')) return '🚪 Не начинал';
    if (signs.includes('left_voluntarily')) return '🚪 Ушёл сам';
    if (signs.includes('stopped_studying')) return '🚪 Перестал учиться';
    return LEFT_LINE;
  }

  private static status({ kind, days }: StudyStatusData): string {
    switch (kind) {
      case 'onTrack':
        return '🏃 Учёба идёт в темпе';
      case 'pause':
        return `⚠️ Пауза в учёбе: ${days} дн.`;
      case 'slowPace':
        return '⚠️ Темп ниже, чем у группы';
      case 'longPause':
        return `🛑 Долгая пауза: ${days} дн.`;
      case 'awaitsOutcome':
        return '⏳ Программа пройдена, ждёт итога';
    }
  }

  /** «📅 Последнее занятие»: меньше суток назад — в часах, иначе в днях. */
  private static lastSession(hours: number): string {
    const ago =
      hours < DAY_HOURS
        ? `${Math.max(1, Math.round(hours))} ч.`
        : `${Math.round(hours / DAY_HOURS)} дн.`;
    return `📅 Последнее занятие: ${ago} назад`;
  }
}
