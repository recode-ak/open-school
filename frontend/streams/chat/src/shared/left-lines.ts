import type { LocalZone } from '@o-scl/kernel';

/** Строки ушедшего (spec leave-return SC-4, SC-6 п. 3, SC-9). */
const TEXTS = {
  self: '🚪 Ты покинул учёбу в этом потоке',
  lapsed: '🚪 Ты перестал учиться в этом потоке',
  other: '🚪 Ты покинул учёбу в этом потоке',
  kept: ' — прогресс сохранён',
  enrolling: ' — записаться снова можно, пока идёт набор.',
  closed:
    '. Поток завершён — вернуться в него нельзя; новый поток курса — открой курс и выбери поток.',
  pending:
    '⏳ Ты попросился обратно {day} — ждёт решения ментора, бот напишет.',
  lastDecline: '🚫 Ментор не принял прошлую просьбу: ',
} as const;

/** Как ушёл — ключ первой строки. */
type How = 'self' | 'lapsed' | 'other';

/**
 * Строки ушедшего о своей записи — одни у карточки потока и подтверждения
 * просьбы вернуться: как ушёл и прогресс, «вернуться нельзя» у закрытого
 * потока, «записаться снова» в наборе, ждущая просьба, прошлый отказ.
 */
export class LeftLines {
  private constructor() {}

  /** Как ушёл и прогресс сохранён («пройдено N из M шагов», не прочитан — без него). */
  static head(
    how: How,
    progress?: { readonly completed: number; readonly total: number },
  ): string {
    return progress === undefined
      ? `${TEXTS[how]}${TEXTS.kept}.`
      : `${TEXTS[how]}${TEXTS.kept}: пройдено ${progress.completed} из ${progress.total} шагов.`;
  }

  /** Ушёл, поток в наборе: записаться снова, как новичок (SC-9, О-1). */
  static enrolling(): string {
    return `${TEXTS.self}${TEXTS.enrolling}`;
  }

  /** Поток завершён или в архиве: вернуться нельзя (SC-4 п. 6). */
  static closed(how: How): string {
    return `${TEXTS[how]}${TEXTS.closed}`;
  }

  /** Просьба ждёт: день подачи коротко по зоне места (SC-4 п. 4). */
  static pending(at: number, zone: LocalZone): string {
    return TEXTS.pending.replace('{day}', zone.formatShortDate(at));
  }

  /** Прошлый отказ ментора с причиной (SC-6 п. 3). */
  static lastDecline(reason: string): string {
    return `${TEXTS.lastDecline}${reason}`;
  }
}
