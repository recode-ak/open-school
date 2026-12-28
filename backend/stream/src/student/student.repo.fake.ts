import {
  StudentAr,
  StudentArDef,
  type StudentMark,
  StudentRecord,
  type StudentState,
} from '@o-scl/domain/stream';
import { MemoryRepo } from 'dmg-core/testing';
import type { StudentRepo } from './student.repo';

/**
 * Фейк порта `StudentRepo` для тестов UC: запись — память базы, выборки —
 * `where` по ключам снимка и вопросы Ar (`isInProgress`, `isGraduate`,
 * `hasOpenSession`, `hasPendingReturn`), как у `StudentJsonRepo` (сверяет `RepoContract`, D-128).
 * Тест вправе присвоить ответ полем — присваивание заменяет реализованную
 * выборку.
 */
export class StudentRepoFake
  extends MemoryRepo<StudentAr, StudentState>
  implements StudentRepo
{
  constructor() {
    super(StudentArDef, StudentAr.restore);
  }

  findById = async (uuid: string) => this.select((s) => s.uuid === uuid)[0];
  findByStream = async (streamId: string) =>
    this.select((s) => s.streamId === streamId);
  findByStreams = async (streamIds: readonly string[]) =>
    this.select((s) => streamIds.includes(s.streamId));
  findByUser = async (userId: string) =>
    this.select((s) => s.userId === userId);
  findStudying = async () =>
    this.select(() => true).filter((student) => student.isInProgress());
  findWithOpenSession = async () =>
    this.select(() => true).filter((student) => student.hasOpenSession());
  findRequested = async () =>
    this.select(() => true).filter((student) => student.isRequested());
  findReturnRequested = async () =>
    this.select(() => true).filter((student) => student.hasPendingReturn());
  findGraduates = async () =>
    this.select(() => true).filter((student) => student.isGraduate());
  findEndedSince = async (since: number) =>
    this.select(() => true).filter((student) => student.hasEndedSince(since));
  findBegun = async (streamId: string) =>
    this.where((s) => s.streamId === streamId).filter(
      (student) => student.begun() !== undefined && !student.isVoid(),
    );
  marks = async (): Promise<StudentMark[]> =>
    this.where(() => true)
      .filter((student) => !student.isVoid())
      .map((student) => {
        const { uuid, version } = student;
        const { streamId, userId } = student.view();
        const begun = student.begun();
        return StudentRecord.mark({ uuid, version, streamId, userId, begun });
      });

  private select(predicate: (snapshot: StudentState) => boolean): StudentAr[] {
    return this.where(predicate).filter((student) => !student.isUnconfirmed());
  }
}
