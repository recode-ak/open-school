import type { StudentAr } from './student/student.ar';

/**
 * Итог потока числами — слова, с которыми закрывают его проект в polis. Человек
 * считается один раз, сколько бы записей у него ни было.
 *
 * @see ./stream-polis-summary.test.ts
 */
export class StreamPolisSummary {
  constructor(private readonly students: readonly StudentAr[]) {}

  text(): string {
    const studied = this.people((it) => it.stays().length > 0);
    const passed = this.people((it) => it.isPassed());
    return `Поток завершён. Учились ${studied}, прошли модуль ${passed}`;
  }

  /** Сколько людей, а не записей. */
  private people(isCounted: (student: StudentAr) => boolean): number {
    const counted = this.students.filter(isCounted);
    return new Set(counted.map((it) => it.view().userId)).size;
  }
}
