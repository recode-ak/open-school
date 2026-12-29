import { SpelledCount } from '../spelled-count';
import { LessonTitles } from './lesson-titles';
import type { ProjectWork } from './student-report.types';

const LESSONS = new SpelledCount({
  one: 'урок',
  few: 'урока',
  many: 'уроков',
});

/**
 * Слова записи о неделе студента в цели учебного проекта: какие уроки
 * закончены. Главное — первым предложением, названия — после: за неделю их
 * бывает много. Начатое не называется, это видно по дням. Их видят все,
 * поэтому без имени и оценок; форма безличная.
 *
 * @see ./project-week-text.test.ts
 */
export class ProjectWeekText {
  private readonly titles: LessonTitles;

  constructor(private readonly week: ProjectWork) {
    this.titles = new LessonTitles(week);
  }

  text(): string {
    const { lessons, isDone } = this.week;
    const [one, ...rest] = lessons.finished;
    if (one === undefined) return this.titles.unfinished();
    const list = LessonTitles.list(lessons.finished);
    const steps = this.titles.steps();
    const count = LESSONS.of(lessons.finished.length);
    if (isDone) {
      const done = rest.length === 0 ? `урок ${list}` : count;
      const names = rest.length === 0 ? '' : `: ${list}`;
      return `Учебный проект закончен. За неделю — ${done}, ${steps}${names}.`;
    }
    if (rest.length === 0) return `Закончен урок ${list}, ${steps}.`;
    const verb = SpelledCount.verb('Закончен', lessons.finished.length);
    return `${verb} ${count}, ${steps}. Уроки: ${list}.`;
  }
}
