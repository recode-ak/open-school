import type { StudentWork } from './study-day.types';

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
  constructor(private readonly students: readonly StudentWork[]) {}

  /** Слова о дне; никто не занимался — `undefined`: записи нет. */
  text(): string | undefined {
    const { students } = this;
    if (students.length === 0) return undefined;
    const work = students.map((it) => it.work);
    const sum = (count: (it: (typeof work)[number]) => number) =>
      work.reduce((total, it) => total + count(it), 0);
    const done = [
      this.phrase(
        'Закончен',
        sum((it) => it.lessons.finished.length),
        LESSONS,
      ),
      this.phrase(
        'Закончен',
        sum((it) => it.projects.finished.length),
        PROJECTS,
      ),
      this.phrase(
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
            this.phrase(
              'Начат',
              sum((it) => it.lessons.started.length),
              LESSONS,
            ) ??
              this.phrase(
                'Сделан',
                sum((it) => it.steps),
                STEPS,
              ),
          ].filter((it) => it !== undefined);
    const tail = rest
      .map((it, n) => (n === 0 ? it : it.toLowerCase()))
      .join(', ');
    const head = this.people(students.length);
    return tail === '' ? head : `${head} ${tail}.`;
  }

  /** Время всех вместе; вышел ноль — `undefined`: polis принимает от одной. */
  minutes(): number | undefined {
    const sum = this.students.reduce((total, it) => total + it.work.minutes, 0);
    return sum || undefined;
  }

  private people(count: number): string {
    const collective = PEOPLE_WORDS[count - 2];
    if (collective !== undefined) return `Занимались ${collective}.`;
    if (count === 1) return 'Занимался один человек.';
    const verb = this.isSingle(count) ? 'Занимался' : 'Занимались';
    return `${verb} ${count} ${this.form(count, PEOPLE)}.`;
  }

  /** «Закончено три урока»; нечего считать — `undefined`. */
  private phrase(
    verb: 'Закончен' | 'Начат' | 'Сделан',
    count: number,
    forms: Forms,
  ): string | undefined {
    if (count === 0) return undefined;
    // Шаги — цифрами, как в сводках
    const word =
      (forms === STEPS ? undefined : COUNT_WORDS[count - 1]) ?? String(count);
    const ending = this.isSingle(count) ? '' : 'о';
    return `${verb}${ending} ${word} ${this.form(count, forms)}`;
  }

  /** 1, 21, 31… — кроме 11. */
  private isSingle(count: number): boolean {
    return count % 10 === 1 && count % 100 !== 11;
  }

  private form(count: number, [one, few, many]: Forms): string {
    if (this.isSingle(count)) return one;
    const last = count % 10;
    const teens = count % 100 >= 12 && count % 100 <= 14;
    return last >= 2 && last <= 4 && !teens ? few : many;
  }
}
