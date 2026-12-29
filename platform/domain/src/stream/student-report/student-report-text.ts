import { CountedWord } from '../counted-word';
import type { ProjectDay } from './student-report.types';

const STEPS = new CountedWord({ one: 'шаг', few: 'шага', many: 'шагов' });

/**
 * Слова записи о дне студента в цели учебного проекта. Их видят все, поэтому
 * только сделанное: без имени и оценок (минуты — отдельным полем); форма безличная — пола школа не
 * знает.
 *
 * @see ./student-report-text.test.ts
 */
export class StudentReportText {
  constructor(private readonly day: ProjectDay) {}

  text(): string {
    const { lessons, isDone } = this.day;
    if (lessons.finished.length === 0) return this.unfinished();
    return isDone ? this.projectDone() : this.finished();
  }

  private projectDone(): string {
    const { finished } = this.day.lessons;
    const head =
      finished.length === 1
        ? 'Закончен последний урок'
        : 'Закончены последние уроки';
    return `${head} ${this.titles(finished)}, ${this.steps()}. Учебный проект сделан.`;
  }

  private finished(): string {
    const { finished, started } = this.day.lessons;
    const head = finished.length === 1 ? 'Закончен урок' : 'Закончены уроки';
    const verb = started.length === 1 ? 'начат' : 'начаты';
    const next =
      started.length === 0 ? '' : `, ${verb} ${this.titles(started)}`;
    return `${head} ${this.titles(finished)}${next}: ${this.steps()} за день.`;
  }

  private unfinished(): string {
    const { going, started } = this.day.lessons;
    const open = [...going, ...started];
    return open.length === 1
      ? `${this.steps()} урока ${this.titles(open)}, урок ещё не закончен.`
      : `${this.steps()} уроков ${this.titles(open)}, они ещё не закончены.`;
  }

  private steps(): string {
    return STEPS.of(this.day.steps);
  }

  private titles(titles: readonly string[]): string {
    return titles.map((it) => `«${it}»`).join(', ');
  }
}
