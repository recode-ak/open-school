import { LocalZone } from '@o-scl/kernel';
import { LAPSE_PAUSE_TEXTS } from '@o-scl/ui';
import { DefText } from 'dmg-ui';

/**
 * «Не считая паузы по <день>»: одно место, где шаблоны `LAPSE_PAUSE_TEXTS`
 * становятся текстом, — сообщения цепочки «перестал учиться» (К-9а) студенту
 * и ментору и строка «Без занятий» статуса учёбы (К-5а). День паузы в конце
 * предложения — с точкой конца фразы («27 мая.»), внутри — без неё.
 */
export class PauseExcept {
  private constructor() {}

  /** Приставка к дням: «, не считая паузы по 23 дек.»; паузы не было — пусто. */
  static suffix(pauseLastDay: string | undefined): string {
    return pauseLastDay === undefined
      ? ''
      : DefText.fill(LAPSE_PAUSE_TEXTS.exceptPause, {
          date: PauseExcept.day(pauseLastDay),
        });
  }

  /**
   * Приставка внутри фразы — за днём идёт «;» и продолжение: «, не считая
   * паузы по 27 мая»; паузы не было — пусто.
   */
  static inner(pauseLastDay: string | undefined): string {
    return pauseLastDay === undefined
      ? ''
      : DefText.fill(LAPSE_PAUSE_TEXTS.exceptPause, {
          date: LocalZone.shortDay(pauseLastDay),
        });
  }

  /** Строка дней записи «перестал учиться» студенту — только после паузы. */
  static lapsedDays(days: number, pauseLastDay: string): string {
    return DefText.fill(LAPSE_PAUSE_TEXTS.lapsedDays, {
      days,
      date: PauseExcept.day(pauseLastDay),
    });
  }

  private static day(day: string): string {
    return LocalZone.sentenceEnd(LocalZone.shortDay(day));
  }
}
