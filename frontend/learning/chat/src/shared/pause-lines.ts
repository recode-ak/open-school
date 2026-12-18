import { LocalZone } from '@o-scl/kernel';
import { PAUSE_TERM_TEXTS, PAUSE_TEXTS } from '@o-scl/ui';
import { DefText } from 'dmg-ui';

/**
 * Строки паузы в беседе: подстановки (`DefText.fill` пакета) в тексты описания
 * (`PAUSE_TEXTS`, `PAUSE_TERM_TEXTS`) — день школы «23 дек.», остаток и срок потока. Одно
 * место, где шаблоны паузы становятся текстом, — у хаба, экрана срока и шага.
 */
export class PauseLines {
  private constructor() {}

  /** Остаток паузы в потоке: «осталось N дн. из M» или «не осталось». */
  static left(left: number, term: number): string {
    return left > 0
      ? DefText.fill(PAUSE_TEXTS.left, { left, term })
      : DefText.fill(PAUSE_TEXTS.noneLeft, { term });
  }

  /** Значение «Учёба:» хаба на паузе. */
  static hubPaused(day: string): string {
    return DefText.fill(PAUSE_TEXTS.hubPaused, {
      date: LocalZone.shortDay(day),
    });
  }

  /** Строка шага занятия на паузе без занятия. */
  static stepPaused(day: string): string {
    return DefText.fill(PAUSE_TEXTS.stepPaused, {
      date: LocalZone.shortDay(day),
    });
  }

  /** Вторая строка вида «продлить»: нынешний последний день паузы. */
  static now(day: string): string {
    return DefText.fill(PAUSE_TERM_TEXTS.now, { date: PauseLines.end(day) });
  }

  /**
   * Вторая строка вида «продлить»: на паузе — нынешний последний день; в день
   * после — «Пауза была по …»; кончилась занятием — «закончилась занятием».
   */
  static extendNow(day: string, ended: 'term' | 'study' | undefined): string {
    if (ended === 'study') {
      return DefText.fill(PAUSE_TERM_TEXTS.studiedNow, {
        date: LocalZone.shortDay(day),
      });
    }
    if (ended === 'term') {
      return DefText.fill(PAUSE_TERM_TEXTS.dayAfterNow, {
        date: PauseLines.end(day),
      });
    }
    return PauseLines.now(day);
  }

  /**
   * Строка о менторе у вида «взять»: ему уже сообщено о простое — сообщение
   * придёт при любом сроке, без дня; иначе с какого последнего дня паузы ему
   * придёт одно сообщение; дня нет — строки нет.
   */
  static mentorNew(fromDay: string | undefined, knows: boolean): string[] {
    if (knows) return [PAUSE_TERM_TEXTS.mentorAny];
    return fromDay === undefined
      ? []
      : [
          DefText.fill(PAUSE_TERM_TEXTS.mentorFrom, {
            date: LocalZone.shortDay(fromDay),
          }),
        ];
  }

  /**
   * Строка о менторе у вида «продлить» (SC-7): ему уже сообщали — получит
   * новую дату; нет — с какого дня получит. Паузу кончило занятие — строки
   * нет: «как было» ему ничего не шлёт.
   */
  static mentorExtend(data: {
    readonly ended?: 'term' | 'study';
    readonly mentorFromLastDay?: string;
    readonly mentorToldLastDay?: string;
  }): string[] {
    if (data.ended === 'study') return [];
    if (data.mentorToldLastDay !== undefined) {
      return [PAUSE_TERM_TEXTS.mentorTold];
    }
    return data.mentorFromLastDay === undefined
      ? []
      : [
          DefText.fill(PAUSE_TERM_TEXTS.mentorFromExtend, {
            date: LocalZone.shortDay(data.mentorFromLastDay),
          }),
        ];
  }

  /**
   * Строки последствий для счёта у вида «взять» (SC-1, SC-4): дни в счёте —
   * с прошлой паузой этого простоя или без, после предупреждения — коротко и
   * строкой о нём. Сказать нечего — пусто.
   */
  static counted(counted: {
    readonly days?: number;
    readonly before?: string;
    readonly warnedDay?: string;
    readonly term: number;
  }): string[] {
    const { days, before, warnedDay, term } = counted;
    const lines: string[] = [];
    if (days !== undefined) {
      const warned = warnedDay !== undefined;
      const template =
        before === undefined
          ? warned
            ? PAUSE_TERM_TEXTS.daysWarned
            : PAUSE_TERM_TEXTS.days
          : warned
            ? PAUSE_TERM_TEXTS.daysAroundWarned
            : PAUSE_TERM_TEXTS.daysAround;
      lines.push(
        DefText.fill(template, {
          days,
          term,
          ...(before === undefined ? {} : { date: PauseLines.end(before) }),
        }),
      );
    }
    if (warnedDay !== undefined) {
      lines.push(
        DefText.fill(PAUSE_TERM_TEXTS.warned, {
          date: PauseLines.end(warnedDay),
        }),
      );
    }
    return lines;
  }

  /** Абзац хаба в день, когда паузу кончило занятие. */
  static hubStudied(day: string): string {
    return DefText.fill(PAUSE_TEXTS.hubStudied, {
      date: LocalZone.shortDay(day),
    });
  }

  /** День школы в конце фразы: «23 дек.», «27 мая.». */
  private static end(day: string): string {
    return LocalZone.sentenceEnd(LocalZone.shortDay(day));
  }

  /** Заголовок экрана срока: взять или продлить, с названием потока. */
  static title(extend: boolean, title: string): string {
    return DefText.fill(
      extend ? PAUSE_TERM_TEXTS.titleExtend : PAUSE_TERM_TEXTS.titleNew,
      { title },
    );
  }
}
