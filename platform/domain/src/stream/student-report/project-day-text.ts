import { LessonTitles } from './lesson-titles';
import type { ProjectWork } from './student-report.types';

/**
 * Слова записи о дне студента в цели учебного проекта: уроки и шаги. Место в
 * программе называет запись в цели студента (`ProgramText`), неделю — `ProjectWeekText`. Их видят все,
 * поэтому без имени и оценок; форма безличная — пола школа не знает.
 *
 * @see ./project-day-text.test.ts
 */
export class ProjectDayText {
  private readonly titles: LessonTitles;

  constructor(private readonly day: ProjectWork) {
    this.titles = new LessonTitles(day);
  }

  text(): string {
    const { lessons, isDone } = this.day;
    if (lessons.finished.length === 0) return this.titles.unfinished();
    return isDone ? this.projectDone() : this.finished();
  }

  private projectDone(): string {
    const { finished } = this.day.lessons;
    const head =
      finished.length === 1
        ? 'Закончен последний урок'
        : 'Закончены последние уроки';
    return `${head} ${LessonTitles.list(finished)}, ${this.titles.steps()}. Учебный проект закончен.`;
  }

  private finished(): string {
    const { finished, started } = this.day.lessons;
    const head = finished.length === 1 ? 'Закончен урок' : 'Закончены уроки';
    const verb = started.length === 1 ? 'начат' : 'начаты';
    const next =
      started.length === 0 ? '' : `, ${verb} ${LessonTitles.list(started)}`;
    return `${head} ${LessonTitles.list(finished)}${next}: ${this.titles.steps()} за день.`;
  }
}
