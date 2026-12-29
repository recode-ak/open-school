import { CountedWord } from '../counted-word';
import { SpelledCount } from '../spelled-count';
import type { StudentWork, StudyWork } from './study-day.types';

/** «Занимались двое… десятеро». */
const PEOPLE_WORDS = [
  'двое',
  'трое',
  'четверо',
  'пятеро',
  'шестеро',
  'семеро',
  'восьмеро',
  'девятеро',
  'десятеро',
];

const LESSONS = new SpelledCount({
  one: 'урок',
  few: 'урока',
  many: 'уроков',
});
const PROJECTS = new SpelledCount({
  one: 'учебный проект',
  few: 'учебных проекта',
  many: 'учебных проектов',
});
const STEPS = new CountedWord({ one: 'шаг', few: 'шага', many: 'шагов' });
const PEOPLE = new CountedWord({
  one: 'человек',
  few: 'человека',
  many: 'человек',
});
const STUDIED = new CountedWord({
  one: 'Занимался',
  few: 'Занимались',
  many: 'Занимались',
});

/**
 * Сделанное группой — словами для записей в polis о дне и о неделе. Уроки и
 * проекты считаются по студентам: два студента, закончившие один урок, — два
 * урока. Нечего считать — `undefined`.
 *
 * @see ./stream-day-report.test.ts
 */
export class GroupWork {
  constructor(private readonly students: readonly StudentWork[]) {}

  /** «Занимались трое.» */
  people(): string {
    const count = this.students.length;
    const collective = PEOPLE_WORDS[count - 2];
    if (collective !== undefined) return `Занимались ${collective}.`;
    if (count === 1) return 'Занимался один человек.';
    return `${STUDIED.form(count)} ${PEOPLE.of(count)}.`;
  }

  /** «Закончено три урока», «Начат один урок». */
  lessons(what: 'finished' | 'started'): string | undefined {
    return GroupWork.phrase(what, this.count('lessons', what), LESSONS);
  }

  projects(what: 'finished' | 'started'): string | undefined {
    return GroupWork.phrase(what, this.count('projects', what), PROJECTS);
  }

  /** «Закончено четыре урока и один учебный проект». */
  finished(): string | undefined {
    const lessons = this.lessons('finished');
    const count = this.count('projects', 'finished');
    if (lessons === undefined || count === 0) {
      return lessons ?? this.projects('finished');
    }
    return `${lessons} и ${PROJECTS.of(count)}`;
  }

  /** «Сделано 5 шагов»: шаги — цифрами, как в сводках. */
  steps(): string | undefined {
    const count = this.sum((it) => it.steps);
    return count === 0
      ? undefined
      : `${SpelledCount.verb('Сделан', count)} ${STEPS.of(count)}`;
  }

  /** Время всех вместе. */
  minutes(): number {
    return this.sum((it) => it.minutes);
  }

  private count(
    units: 'lessons' | 'projects',
    what: 'finished' | 'started',
  ): number {
    return this.sum((it) => it[units][what].length);
  }

  private sum(of: (work: StudyWork) => number): number {
    return this.students.reduce((total, it) => total + of(it.work), 0);
  }

  private static phrase(
    what: 'finished' | 'started',
    count: number,
    noun: SpelledCount,
  ): string | undefined {
    if (count === 0) return undefined;
    const verb = what === 'finished' ? 'Закончен' : 'Начат';
    return `${SpelledCount.verb(verb, count)} ${noun.of(count)}`;
  }
}
