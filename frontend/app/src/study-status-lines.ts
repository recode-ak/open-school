import { LocalZone } from '@o-scl/kernel';
import { PAUSE_TEXTS, type StudyRecordStateName } from '@o-scl/ui';
import { DefText } from 'dmg-ui';
import { ModuleOutcomeWords } from './module-outcome-words';
import { PauseExcept } from './pause-except';
import { PausesInStream } from './pauses-in-stream';
import { StudyLeave } from './study-leave';
import type { StudyLeaveKind } from './study-leave.types';
import type { StudyStatusData, StudyStatusLine } from './study-status.types';

/** Итог — подписи по словарю домена (`stream.md` §5). */
const END_LINES: Readonly<Partial<Record<StudyRecordStateName, string>>> = {
  advanced: `✅ Модуль ${ModuleOutcomeWords.of('advanced')}`,
  notAdvanced: `🟡 Модуль ${ModuleOutcomeWords.of('not_advanced')}`,
  unfinished: `❌ Модуль ${ModuleOutcomeWords.of('unfinished')}`,
};

/** Строка выбывшего по инициатору ухода (`stream.md` §5). */
const LEFT_LINES: Readonly<Record<StudyLeaveKind, string>> = {
  self: '🚪 Покинул учёбу',
  stopped: '🚪 Перестал учиться',
};

/** Строка выбывшего без причины: прежняя запись без признака ухода. */
const LEFT_LINE = '🚪 Учёба в потоке закончилась';

/** Часов в сутках. */
const DAY_HOURS = 24;

/**
 * Тексты строк состояния записи, положения учёбы, пауз в потоке и последнего
 * занятия. Что показывать, решает код экрана; здесь только слова и формат
 * дней, дат и часов. «Пауза» — только пауза студента (SC-14): простой —
 * «Без занятий». Даты строк — без точки конца фразы: строка, не предложение;
 * начало счёта — по зоне читателя, дни паузы — дни школы.
 */
export class StudyStatusLines {
  private constructor() {}

  /**
   * Строки в порядке показа: итог или причина ухода, положение, паузы в
   * потоке, последнее занятие; для записи без статуса, пауз и итога — пустой
   * список.
   */
  static of(
    state: StudyRecordStateName,
    data: StudyStatusData,
    signs: readonly string[],
    zone: LocalZone,
  ): string[] {
    const end =
      state === 'left' ? StudyStatusLines.left(signs) : END_LINES[state];
    const lines = end === undefined ? [] : [end];
    if (data.status !== undefined) {
      lines.push(StudyStatusLines.status(data.status, zone));
    }
    return [...lines, ...StudyStatusLines.tail(data)];
  }

  /**
   * Значение строки «Статус»: итог или причина ухода — как в `of`; живая запись —
   * «идёт учёба», «на паузе по …», «ждёт старта» или «ждёт итога»; заявки и
   * отказы статуса не имеют.
   */
  static headline(
    state: StudyRecordStateName,
    signs: readonly string[],
    status?: StudyStatusLine,
  ): string | undefined {
    if (state === 'left') return StudyStatusLines.left(signs);
    if (state === 'studying' && status?.kind === 'paused') {
      return `⏸ на паузе по ${StudyStatusLines.day(status.lastDay)}`;
    }
    if (state === 'studying') return '📚 идёт учёба';
    if (state === 'waiting') return '⏳ ждёт старта потока';
    if (state === 'programDone') return '⏳ программа пройдена, ждёт итога';
    return END_LINES[state];
  }

  /**
   * Строки под «Статусом»: положение, паузы в потоке и последнее занятие без
   * итога. «Ждёт итога» и «на паузе» названы в `headline`, поэтому здесь не
   * повторяются.
   */
  static details(data: StudyStatusData, zone: LocalZone): string[] {
    const { status, ...rest } = data;
    const named = status?.kind === 'awaitsOutcome' || status?.kind === 'paused';
    return StudyStatusLines.of(
      'studying',
      status === undefined || named ? rest : { ...rest, status },
      [],
      zone,
    );
  }

  /** Паузы в потоке и последнее занятие — после положения. */
  private static tail(data: StudyStatusData): string[] {
    const lines: string[] = [];
    if (data.pauses !== undefined) {
      lines.push(PausesInStream.line(data.pauses));
    }
    if (data.lastActivity !== undefined) {
      lines.push(StudyStatusLines.lastSession(data.lastActivity.hours));
    }
    return lines;
  }

  /** Причина ухода по признакам исхода; «не начинал» сильнее причины, нет признаков — без причины. */
  private static left(signs: readonly string[]): string {
    if (signs.includes('never_started')) return '🚪 Не начинал';
    const kind = StudyLeave.of(signs);
    return kind === undefined ? LEFT_LINE : LEFT_LINES[kind];
  }

  private static status(status: StudyStatusLine, zone: LocalZone): string {
    switch (status.kind) {
      case 'onTrack':
        return '🏃 Учёба идёт в темпе';
      case 'idle':
        return `⚠️ Без занятий: ${StudyStatusLines.idleDays(status, zone)}`;
      case 'slowPace':
        return '⚠️ Темп ниже, чем у группы';
      case 'longIdle':
        return `🛑 Без занятий: ${StudyStatusLines.idleDays(status, zone)}`;
      case 'awaitsOutcome':
        return '⏳ Программа пройдена, ждёт итога';
      case 'paused':
        return DefText.fill(PAUSE_TEXTS.hubPaused, {
          date: StudyStatusLines.day(status.lastDay),
        });
    }
  }

  /**
   * «N дн.» с паузой простоя и началом счёта: «5 дн.; счёт — с 13 дек.»,
   * «12 дн., не считая паузы по 23 дек.; счёт — с 13 дек.»; начала счёта нет —
   * без второй части.
   */
  private static idleDays(status: StudyStatusLine, zone: LocalZone): string {
    const from =
      status.from === undefined
        ? ''
        : `; счёт — с ${zone.formatShortDate(status.from)}`;
    return `${status.days ?? 0} дн.${PauseExcept.inner(status.pauseLastDay)}${from}`;
  }

  /** День школы «23 дек.»; нет дня — пусто (данные экрана без него не бывают). */
  private static day(day: string | undefined): string {
    return day === undefined ? '' : LocalZone.shortDay(day);
  }

  /**
   * «📅 Последнее занятие»: меньше часа назад — «только что», меньше суток —
   * в полных часах, иначе в полных сутках, как дни без занятий домена
   * (`inactiveDays`): на одной карточке «Без занятий: 4 дн.» и «5 дн. назад»
   * не спорят.
   */
  private static lastSession(hours: number): string {
    return `📅 Последнее занятие: ${StudyStatusLines.ago(hours)}`;
  }

  private static ago(hours: number): string {
    if (hours < 1) return 'только что';
    return hours < DAY_HOURS
      ? `${Math.floor(hours)} ч. назад`
      : `${Math.floor(hours / DAY_HOURS)} дн. назад`;
  }
}
