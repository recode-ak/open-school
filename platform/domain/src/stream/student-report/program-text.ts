import { CountedWord } from '../counted-word';
import { PassedLessons } from '../passed-lessons';
import type { ProgramProject, ProgramWork } from './student-report.types';

const STEPS = new CountedWord({ one: 'шаг', few: 'шага', many: 'шагов' });

/**
 * Слова записи в цели студента, о дне и о неделе одни: место в программе и
 * сделанное. Уроки называет запись в цели учебного проекта (`ProjectDayText`,
 * `ProjectWeekText`). Их видят все, поэтому без имени и оценок; форма безличная —
 * пола школа не знает.
 *
 * @see ./program-text.test.ts
 */
export class ProgramText {
  constructor(private readonly work: ProgramWork) {}

  text(): string {
    const { finished, started, going } = this.work.touched;
    if (finished.length > 0) return this.finished(finished, started);
    return this.open(
      [...going, ...started].sort((a, b) => a.number - b.number),
    );
  }

  private finished(
    finished: readonly ProgramProject[],
    started: readonly ProgramProject[],
  ): string {
    const head = finished.length === 1 ? 'Закончен' : 'Закончены';
    const verb = started.length === 1 ? 'начат' : 'начаты';
    const next =
      started.length === 0
        ? ''
        : `, ${verb} ${ProgramText.word(started)} ${ProgramText.list(started)}`;
    const end = this.work.isDone ? ' Программа пройдена.' : '';
    return `${head} ${this.place(finished)}${next}: ${this.steps()}.${end}`;
  }

  /** Сколько уроков пройдено — об одном проекте: у двух счёт читался бы общим. */
  private open(projects: readonly ProgramProject[]): string {
    const place = this.place(projects);
    const head = `${place.charAt(0).toUpperCase()}${place.slice(1)}`;
    const [one, ...rest] = projects;
    const passed =
      one === undefined || rest.length > 0 || one.lessons.passed === 0
        ? ''
        : `, ${new PassedLessons(one.lessons.passed, one.lessons.total).text()}`;
    return `${head}: ${this.steps()}${passed}.`;
  }

  /** «проект 2 из 6 «Основы»», «проекты 1 «Введение» и 2 «Основы» из 6». */
  private place(projects: readonly ProgramProject[]): string {
    const total = `из ${this.work.projects}`;
    const [one, ...rest] = projects;
    return one !== undefined && rest.length === 0
      ? `проект ${one.number} ${total} «${one.title}»`
      : `${ProgramText.word(projects)} ${ProgramText.list(projects)} ${total}`;
  }

  private steps(): string {
    return STEPS.of(this.work.steps);
  }

  private static word(projects: readonly ProgramProject[]): string {
    return projects.length === 1 ? 'проект' : 'проекты';
  }

  private static list(projects: readonly ProgramProject[]): string {
    const names = projects.map((it) => `${it.number} «${it.title}»`);
    const last = names.pop() ?? '';
    return names.length === 0 ? last : `${names.join(', ')} и ${last}`;
  }
}
