import {
  StudentAr,
  StudentArDef,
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

  findById = async (uuid: string) => this.restored(uuid);
  findByStream = async (streamId: string) =>
    this.where((s) => s.streamId === streamId);
  findByStreams = async (streamIds: readonly string[]) =>
    this.where((s) => streamIds.includes(s.streamId));
  findByUser = async (userId: string) => this.where((s) => s.userId === userId);
  findStudying = async () =>
    this.where(() => true).filter((student) => student.isInProgress());
  findWithOpenSession = async () =>
    this.where(() => true).filter((student) => student.hasOpenSession());
  findRequested = async () =>
    this.where(() => true).filter((student) => student.isRequested());
  findReturnRequested = async () =>
    this.where(() => true).filter((student) => student.hasPendingReturn());
  findGraduates = async () =>
    this.where(() => true).filter((student) => student.isGraduate());
}
