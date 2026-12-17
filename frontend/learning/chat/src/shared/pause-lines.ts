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
    return DefText.fill(PAUSE_TERM_TEXTS.now, {
      date: LocalZone.sentenceEnd(LocalZone.shortDay(day)),
    });
  }

  /** Заголовок экрана срока: взять или продлить, с названием потока. */
  static title(extend: boolean, title: string): string {
    return DefText.fill(
      extend ? PAUSE_TERM_TEXTS.titleExtend : PAUSE_TERM_TEXTS.titleNew,
      { title },
    );
  }
}
