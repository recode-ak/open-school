import { LocalZone } from '@o-scl/kernel';
import { PAUSE_TERM_TEXTS, PAUSE_TEXTS } from '@o-scl/ui';

/**
 * Строки паузы в беседе: подстановки в тексты описания (`PAUSE_TEXTS`,
 * `PAUSE_TERM_TEXTS`) — день школы «23 дек.», остаток и срок потока. Одно
 * место, где шаблоны паузы становятся текстом, — у хаба, экрана срока и шага.
 */
export class PauseLines {
  private constructor() {}

  /** Остаток паузы в потоке: «осталось N дн. из M» или «не осталось». */
  static left(left: number, term: number): string {
    return left > 0
      ? PauseLines.fill(PAUSE_TEXTS.left, { left, term })
      : PauseLines.fill(PAUSE_TEXTS.noneLeft, { term });
  }

  /** Значение «Учёба:» хаба на паузе. */
  static hubPaused(day: string): string {
    return PauseLines.fill(PAUSE_TEXTS.hubPaused, {
      date: LocalZone.shortDay(day),
    });
  }

  /** Строка шага занятия на паузе без занятия. */
  static stepPaused(day: string): string {
    return PauseLines.fill(PAUSE_TEXTS.stepPaused, {
      date: LocalZone.shortDay(day),
    });
  }

  /** Вторая строка вида «продлить»: нынешний последний день паузы. */
  static now(day: string): string {
    const line = PauseLines.fill(PAUSE_TERM_TEXTS.now, {
      date: LocalZone.shortDay(day),
    });
    // Краткий месяц обычно кончается точкой («23 дек.»), но не всякий («27 мая»).
    return line.endsWith('.') ? line : `${line}.`;
  }

  /** Заголовок экрана срока: взять или продлить, с названием потока. */
  static title(extend: boolean, title: string): string {
    return PauseLines.fill(
      extend ? PAUSE_TERM_TEXTS.titleExtend : PAUSE_TERM_TEXTS.titleNew,
      { title },
    );
  }

  /** Подстановка `{ключ}` в шаблон текста. */
  private static fill(
    template: string,
    values: Readonly<Record<string, string | number>>,
  ): string {
    return template.replace(/\{(\w+)\}/g, (whole, key: string) =>
      key in values ? String(values[key]) : whole,
    );
  }
}
