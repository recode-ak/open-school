import { ModuleOutcomeWords } from '@o-scl/fe-app';
import type { FateSnapshot } from './fate-ending.types';

/**
 * Окончание учёбы в карточках дел отзывов — одно место по снимку окна: у
 * окна «завершил» — итог модуля словами итога, у окна «ушёл» — сам покинул
 * учёбу или «перестал учиться». У окна до снимка полей нет — без хвоста.
 *
 * @see ./fate-ending.test.ts
 */
export class FateEnding {
  private constructor(private readonly fate: FateSnapshot) {}

  static of(fate: FateSnapshot): FateEnding {
    return new FateEnding(fate);
  }

  /** Хвост строки ментора после «закончилась»; снимка нет — пусто. */
  mentorTail(): string {
    const { moduleOutcome, leftBy } = this.fate;
    if (moduleOutcome !== undefined) {
      return `: модуль ${ModuleOutcomeWords.of(moduleOutcome)}`;
    }
    if (leftBy === 'self') return ': студент покинул учёбу';
    if (leftBy === 'stopped') return ': студент перестал учиться';
    return '';
  }

  /** Первая строка карточки студента о его учёбе в потоке `title`. */
  studentLine(title: string): string {
    const { moduleOutcome, leftBy } = this.fate;
    if (leftBy === 'self') return `✍️ Ты покинул учёбу в потоке «${title}»`;
    if (leftBy === 'stopped') {
      return `✍️ Ты перестал учиться в потоке «${title}»`;
    }
    const ended = `✍️ Учёба в потоке «${title}» закончилась`;
    return moduleOutcome === undefined
      ? ended
      : `${ended}: модуль ${ModuleOutcomeWords.of(moduleOutcome)}`;
  }
}
