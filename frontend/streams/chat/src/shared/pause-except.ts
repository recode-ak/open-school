import { LocalZone } from '@o-scl/kernel';
import { LAPSE_PAUSE_TEXTS } from '@o-scl/ui';
import { DefText } from 'dmg-ui';

/**
 * «Не считая паузы» в сообщениях цепочки «перестал учиться» (К-9а): одно
 * место, где шаблоны `LAPSE_PAUSE_TEXTS` становятся текстом, — для студента
 * и ментора. День паузы — «23 дек.» с точкой конца фразы: приставка стоит в
 * конце предложения.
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
