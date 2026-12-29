import { CountedWord } from '../counted-word';
import type { ProjectWork } from './student-report.types';

const STEPS = new CountedWord({ one: 'шаг', few: 'шага', many: 'шагов' });

/**
 * Общее в словах о дне и о неделе учебного проекта: шаги, названия уроков и
 * отрезок, на котором ничего не закончено.
 *
 * @see ./project-day-text.test.ts
 */
export class LessonTitles {
  constructor(private readonly work: ProjectWork) {}

  /** «3 шага в уроке «Массивы».» */
  unfinished(): string {
    const { going, started } = this.work.lessons;
    const open = [...going, ...started];
    const where = open.length === 1 ? 'в уроке' : 'в уроках';
    return `${this.steps()} ${where} ${LessonTitles.list(open)}.`;
  }

  /** «14 шагов». */
  steps(): string {
    return STEPS.of(this.work.steps);
  }

  /** «Массивы», «Объекты» — в кавычках. */
  static list(titles: readonly string[]): string {
    return titles.map((it) => `«${it}»`).join(', ');
  }
}
