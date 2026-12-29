import { GroupWork } from './group-work';
import type { StudentWork } from './study-day.types';

/**
 * Слова записи о неделе потока в polis: сколько занимались и что закончено.
 * Строкой они встают и в отчёт компании, поэтому коротко; начатое не
 * называется. Их видят все: без имён, минут, оценок и «N из M».
 *
 * @see ./stream-week-report.test.ts
 */
export class StreamWeekReport {
  constructor(private readonly students: readonly StudentWork[]) {}

  /** Слова о неделе; никто не занимался — `undefined`: записи нет. */
  text(): string | undefined {
    if (this.students.length === 0) return undefined;
    const group = new GroupWork(this.students);
    const done = group.finished() ?? group.steps();
    return done === undefined ? group.people() : `${group.people()} ${done}.`;
  }
}
