import { LocalZone } from '@o-scl/kernel';
import type { ProgramSessionData, ProgramSessionSummaryData } from '@o-scl/ui';
import { SessionPlural } from './session-plural';

/** Строка группы занятия в хабе: подпись жирным и значение. */
export type SessionRow = { readonly label: string; readonly value: string };

/**
 * Строки занятия в беседе: состояние занятия в хабе, строка карточки шага без
 * занятия, итог занятия в «шаг завершён» и сообщения уведомлений. Формулировка
 * итога одна — «Занятие 1 ч 25 мин, пройдено шагов: 4», — её части собирает
 * `summaryOf`. Время — по зоне места: `чч:мм (UTC+5)`, дата `дд.мм.гггг` —
 * только когда сутки занятия и последнего действия в зоне разные.
 */
export class SessionTexts {
  private constructor(
    private readonly session: ProgramSessionData,
    private readonly timeZone: string,
  ) {}

  /** Группа занятия записи в хабе по блоку `session`. */
  static of(session: ProgramSessionData, timeZone: string): SessionTexts {
    return new SessionTexts(session, timeZone);
  }

  /** Занятия нет: строка хаба. */
  static readonly notStarted = '⏹ Занятие не начато';

  /** Строка карточки шага: тело читается, отметка шага ждёт занятия. */
  static readonly noSessionOnStep =
    '⏹ Занятие не начато — чтобы отметить шаг, начни занятие';

  /** Длительность занятия: «1 ч 25 мин», «45 мин», «2 ч». */
  static duration(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (hours === 0) return `${rest} мин`;
    return rest === 0 ? `${hours} ч` : `${hours} ч ${rest} мин`;
  }

  /** Итог занятия одной формулировкой: «Занятие 1 ч 25 мин, пройдено шагов: 4». */
  static summary(summary: ProgramSessionSummaryData): string {
    return `Занятие ${SessionTexts.summaryOf(summary)}`;
  }

  /**
   * Группа занятия в хабе — строки «подпись: значение»: «Сейчас» всегда (идёт
   * или не начато — начать можно, пока занятия нет), «Последнее занятие» —
   * итог прошлого, а закрытого таймером — ещё срок возврата.
   */
  rows(): readonly SessionRow[] {
    const open = this.session.open;
    if (open !== undefined) {
      return [
        {
          label: 'Сейчас:',
          value: this.running(open.startedAt, open.lastActionAt),
        },
      ];
    }
    const now = { label: 'Сейчас:', value: SessionTexts.notStarted };
    const last = this.session.last;
    if (last === undefined || last.closedBy === 'reconstructed') return [now];
    return [now, { label: 'Последнее занятие:', value: this.lastValue(last) }];
  }

  /**
   * Значение «Последнего занятия»: «04.12.2026, 1 ч 25 мин, пройдено шагов: 4»;
   * закрытое таймером с открытым окном — причина, итог и срок возврата.
   */
  private lastValue(last: NonNullable<ProgramSessionData['last']>): string {
    const until = this.session.returnableUntil;
    if (last.closedBy === 'timeout' && until !== undefined) {
      return [
        `⏹ закрыто — ${SessionPlural.minutes(last.idleMinutes)} без действий; ${SessionTexts.summaryOf(last)}.`,
        `Если ты занимался, его можно вернуть до ${LocalZone.of(this.timeZone).formatTime(until)}.`,
      ].join(' ');
    }
    const date = LocalZone.of(this.timeZone).formatDate(last.endedAt);
    return `${date}, ${SessionTexts.summaryOf(last)}`;
  }

  /** Части итога занятия: «1 ч 25 мин, пройдено шагов: 4». */
  private static summaryOf(summary: ProgramSessionSummaryData): string {
    return `${SessionTexts.duration(summary.durationMinutes)}, пройдено шагов: ${summary.steps}`;
  }

  /** «▶️ Занятие идёт с 19:40 (UTC+5)»; дата — когда сутки в зоне разные. */
  private running(startedAt: number, lastActionAt: number): string {
    const zone = LocalZone.of(this.timeZone);
    const time = zone.formatTime(startedAt);
    const sameDay =
      zone.formatDate(startedAt) === zone.formatDate(lastActionAt);
    return `▶️ Занятие идёт с ${sameDay ? time : `${zone.formatDate(startedAt)} ${time}`}`;
  }

  /** Блок «шаг завершён»: занятие закрыл конец программы. */
  static closedOnProgramEnd(summary: ProgramSessionSummaryData): string {
    return `⏱ Занятие закрыто: ${SessionTexts.summaryOf(summary)}`;
  }

  /** Сообщение «Занятие скоро закроется»: число минут — из данных. */
  static reminder(minutesLeft: number): string {
    return [
      `⏳ Занятие закроется через ${SessionPlural.minutes(minutesLeft)} без действий.`,
      'Если ещё занимаешься — нажми «Продолжаю».',
    ].join('\n\n');
  }

  /** Сообщение «Занятие закрыто по таймеру»: таймер и окно возврата — из данных. */
  static timedOut(data: {
    readonly durationMinutes: number;
    readonly steps: number;
    readonly idleMinutes: number;
    readonly returnMinutes: number;
  }): string {
    const window =
      data.returnMinutes % 60 === 0
        ? `в течение ${SessionPlural.hours(data.returnMinutes / 60)}`
        : `в течение ${SessionPlural.minutes(data.returnMinutes)}`;
    return [
      `⏹ Занятие закрыто: ${SessionPlural.minutes(data.idleMinutes)} без действий.`,
      `${SessionTexts.summary(data)}.`,
      `Если ты занимался, его можно вернуть — ${window}.`,
    ].join('\n\n');
  }
}
