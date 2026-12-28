import { isDeepStrictEqual } from 'node:util';
import type { Timestamp } from 'dmg-core';
import type { StudentRepo } from '../student/student.repo';
import type {
  StudyPastLinked,
  StudyPastLinks,
  StudyPastVersion,
} from './study-past.types';

/**
 * Ссылки перенесённой учёбы в записях школы. Пишет через репозиторий: замок,
 * сверка версии и состав файла — те же, что у бота.
 *
 * @see ./study-past-records.test.ts
 */
export class StudyPastRecords {
  constructor(
    private readonly students: Pick<StudentRepo, 'findById' | 'save' | 'marks'>,
    private readonly now: () => Timestamp,
  ) {}

  /** Версии всех записей файла: и тех, что без polis не прочитать. */
  async versions(): Promise<readonly StudyPastVersion[]> {
    const marks = await this.students.marks();
    return marks.map(({ uuid, version }) => ({ studentId: uuid, version }));
  }

  async hasLinks({ studentId, links }: StudyPastLinks): Promise<boolean> {
    const student = await this.students.findById(studentId);
    return isDeepStrictEqual(student?.study(), links);
  }

  async link(item: StudyPastLinks): Promise<StudyPastLinked> {
    const { studentId, links, version } = item;
    const student = await this.students.findById(studentId);
    if (student === undefined) return 'changed';
    if (isDeepStrictEqual(student.study(), links)) return 'already';
    if (student.view().version !== version) return 'changed';
    student.linkStudy(links, this.now());
    await this.students.save(student);
    return 'written';
  }
}
