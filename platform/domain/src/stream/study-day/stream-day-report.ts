import { GroupWork } from './group-work';
import type { StudentWork } from './study-day.types';

/**
 * Слова записи итога дня потока в polis: сколько занимались и что сделано.
 * Их видят все, поэтому без имён, оценок и сравнений; форма безличная — пола
 * школа не знает.
 *
 * @see ./stream-day-report.test.ts
 */
export class StreamDayReport {
  private readonly group: GroupWork;

  constructor(private readonly students: readonly StudentWork[]) {
    this.group = new GroupWork(students);
  }

  /** Слова о дне; никто не занимался — `undefined`: записи нет. */
  text(): string | undefined {
    if (this.students.length === 0) return undefined;
    const { group } = this;
    const done = [
      group.lessons('finished'),
      group.projects('finished'),
      group.projects('started'),
    ].filter((it) => it !== undefined);
    // Нечего назвать крупнее — начатые уроки, без них — шаги
    const smaller = group.lessons('started') ?? group.steps() ?? '';
    const tail =
      done.map((it, n) => (n === 0 ? it : it.toLowerCase())).join(', ') ||
      smaller;
    return tail === '' ? group.people() : `${group.people()} ${tail}.`;
  }

  /** Время всех вместе; вышел ноль — `undefined`: polis принимает от одной. */
  minutes(): number | undefined {
    return this.group.minutes() || undefined;
  }
}
