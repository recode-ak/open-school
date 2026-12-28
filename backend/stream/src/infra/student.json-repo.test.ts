import { StudentAr, type StudentState } from '@o-scl/domain/stream';
import { expectOk, RepoContract, testUuid } from 'dmg-core/testing';
import type { StudentRepo } from '../student/student.repo';
import { StudentRepoFake } from '../student/student.repo.fake';
import { StudentJsonRepo } from './student.json-repo';
import { STREAM, STUDENT_QUERIES, T0, USER } from './student-repo.fixture';

// Репозиторий студентов (`<dbDir>/streams/students.json`): массив снимков.
// Контракт репозитория — набор `RepoContract` (D-128); выборки по статусам —
// вопросы Ar (`isInProgress`, `isGraduate`, `hasOpenSession`), фейк отвечает
// теми же вопросами.

new RepoContract<StudentAr, StudentState, StudentRepo>({
  name: 'StudentJsonRepo',
  real: (path) => new StudentJsonRepo(path),
  fake: () => new StudentRepoFake(),
  sample: (uuid) =>
    expectOk(
      StudentAr.create(
        {
          uuid,
          streamId: STREAM,
          userId: USER,
          moduleId: testUuid(8),
          firstStepId: testUuid(9),
          entry: 'enrollment',
        },
        T0,
      ),
    ),
  restore: StudentAr.restore,
  queries: STUDENT_QUERIES,
}).describe();
