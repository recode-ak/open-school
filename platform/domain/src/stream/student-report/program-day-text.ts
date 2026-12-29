import { CountedWord } from '../counted-word';
import { PassedLessons } from '../passed-lessons';
import type { ProgramDay, ProgramProject } from './student-report.types';

const STEPS = new CountedWord({ one: 'шаг', few: 'шага', many: 'шагов' });

/**
 * Слова записи о дне в цели студента: место в программе и сделанное. Уроки
 * называет запись в цели учебного проекта (`ProjectDayText`). Их видят все,
 * поэтому без имени и оценок; форма безличная — пола школа не знает.
 *
 * @see ./program-day-text.test.ts
 */
export class ProgramDayText {
  constructor(private readonly day: ProgramDay) {}

  text(): string {
    const { finished, started, going } = this.day.touched;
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
        : `, ${verb} ${ProgramDayText.word(started)} ${ProgramDayText.list(started)}`;
    const end = this.day.isDone ? ' Программа пройдена.' : '';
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
    const total = `из ${this.day.projects}`;
    const [one, ...rest] = projects;
    return one !== undefined && rest.length === 0
      ? `проект ${one.number} ${total} «${one.title}»`
      : `${ProgramDayText.word(projects)} ${ProgramDayText.list(projects)} ${total}`;
  }

  private steps(): string {
    return STEPS.of(this.day.steps);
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
