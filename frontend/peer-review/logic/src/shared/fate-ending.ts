import type { FateKind, FateSnapshot } from './fate-ending.types';

/**
 * Окончание учёбы в карточках задач отзывов — одно место по снимку окна: у
 * окна «завершил» — итог модуля, у окна «ушёл» — сам покинул учёбу или
 * «перестал учиться». Признак выбирает ветку первой строки в Def обеих задач;
 * у окна до снимка полей нет — признака нет, строка без окончания.
 *
 * @see ./fate-ending.test.ts
 */
export class FateEnding {
  private constructor(private readonly fate: FateSnapshot) {}

  static of(fate: FateSnapshot): FateEnding {
    return new FateEnding(fate);
  }

  /** Признак окончания: итог модуля или кто закончил; снимка нет — `undefined`. */
  kind(): FateKind | undefined {
    return this.fate.moduleOutcome ?? this.fate.leftBy;
  }
}
