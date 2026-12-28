import type { Timestamp } from 'dmg-core';
import type { SchoolDay } from '../school-day';
import { MINUTE_MS } from '../student/student.types';
import {
  REPORT_DEADLINE_HOUR,
  REPORT_INTERVAL_MINUTES,
} from './study-day.const';
import type { DaySpan, StudentWork } from './study-day.types';

/** Числа словами до десяти: «три урока». Дальше — цифрами. */
const COUNT_WORDS = [
  'один',
  'два',
  'три',
  'четыре',
  'пять',
  'шесть',
  'семь',
  'восемь',
  'девять',
  'десять',
];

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

/** Формы после числа: 1, 2–4, 5 и больше. */
type Forms = readonly [one: string, few: string, many: string];

const LESSONS: Forms = ['урок', 'урока', 'уроков'];
const PROJECTS: Forms = [
  'учебный проект',
  'учебных проекта',
  'учебных проектов',
];
const STEPS: Forms = ['шаг', 'шага', 'шагов'];
const PEOPLE: Forms = ['человек', 'человека', 'человек'];

/**
 * Слова записи итога дня потока в polis: сколько занимались и что сделано.
 * Их видят все, поэтому без имён, оценок и сравнений; форма безличная — пола
 * школа не знает. Уроки и проекты считаются по студентам: два студента,
 * закончившие один урок, — два урока.
 *
 * @see ./stream-day-report.test.ts
 */
export class StreamDayReport {
  /**
   * Успеет ли записать день и следующий прогон: в 5:00 polis уже собирает свой
   * итог, поэтому последний прогон до этого часа пишет, что есть.
   */
  static canWait(day: DaySpan, at: Timestamp, school: SchoolDay): boolean {
    const deadline = school.hourOf(school.dayOf(day.to), REPORT_DEADLINE_HOUR);
    return at + REPORT_INTERVAL_MINUTES * MINUTE_MS < deadline;
  }

  /** Слова о дне; никто не занимался — `undefined`: записи нет. */
  static of(students: readonly StudentWork[]): string | undefined {
    if (students.length === 0) return undefined;
    const work = students.map((it) => it.work);
    const sum = (count: (it: (typeof work)[number]) => number) =>
      work.reduce((total, it) => total + count(it), 0);
    const done = [
      StreamDayReport.phrase(
        'Закончен',
        sum((it) => it.lessons.finished.length),
        LESSONS,
      ),
      StreamDayReport.phrase(
        'Закончен',
        sum((it) => it.projects.finished.length),
        PROJECTS,
      ),
      StreamDayReport.phrase(
        'Начат',
        sum((it) => it.projects.started.length),
        PROJECTS,
      ),
    ].filter((it) => it !== undefined);
    // Нечего назвать крупнее — начатые уроки, без них — шаги
    const rest =
      done.length > 0
        ? done
        : [
            StreamDayReport.phrase(
              'Начат',
              sum((it) => it.lessons.started.length),
              LESSONS,
            ) ??
              StreamDayReport.phrase(
                'Сделан',
                sum((it) => it.steps),
                STEPS,
              ),
          ].filter((it) => it !== undefined);
    const tail = rest
      .map((it, n) => (n === 0 ? it : it.toLowerCase()))
      .join(', ');
    const head = StreamDayReport.people(students.length);
    return tail === '' ? head : `${head} ${tail}.`;
  }

  private static people(count: number): string {
    const collective = PEOPLE_WORDS[count - 2];
    if (collective !== undefined) return `Занимались ${collective}.`;
    if (count === 1) return 'Занимался один человек.';
    const verb = StreamDayReport.isSingle(count) ? 'Занимался' : 'Занимались';
    return `${verb} ${count} ${StreamDayReport.form(count, PEOPLE)}.`;
  }

  /** «Закончено три урока»; нечего считать — `undefined`. */
  private static phrase(
    verb: 'Закончен' | 'Начат' | 'Сделан',
    count: number,
    forms: Forms,
  ): string | undefined {
    if (count === 0) return undefined;
    // Шаги — цифрами, как в сводках
    const word =
      (forms === STEPS ? undefined : COUNT_WORDS[count - 1]) ?? String(count);
    const ending = StreamDayReport.isSingle(count) ? '' : 'о';
    return `${verb}${ending} ${word} ${StreamDayReport.form(count, forms)}`;
  }

  /** 1, 21, 31… — кроме 11. */
  private static isSingle(count: number): boolean {
    return count % 10 === 1 && count % 100 !== 11;
  }

  private static form(count: number, [one, few, many]: Forms): string {
    if (StreamDayReport.isSingle(count)) return one;
    const last = count % 10;
    const teens = count % 100 >= 12 && count % 100 <= 14;
    return last >= 2 && last <= 4 && !teens ? few : many;
  }
}
