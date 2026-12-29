import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { StudentReportAr, type StudentReportState } from '@o-scl/domain/stream';
import { expectOk, RepoContract, TempDir, testUuid } from 'dmg-core/testing';
import type { StudentReportRepo } from '../student-report/student-report.repo';
import { StudentReportRepoFake } from '../student-report/student-report.repo.fake';
import { StudentReportJsonRepo } from './student-report.json-repo';

// Отметки о записях дней студентов (`<dbDir>/streams/student-reports.json`):
// массив снимков, одна на запись студента, цель и день. Контракт репозитория —
// набор `RepoContract` (D-128).

const T0 = Date.UTC(2026, 11, 29, 19);
const DAY = '2026-12-29';
const begun = (uuid: string, day = DAY) =>
  expectOk(
    StudentReportAr.create(
      {
        uuid,
        studentId: testUuid('student'),
        streamId: testUuid('stream'),
        projectId: testUuid('project'),
        goalId: testUuid('goal'),
        day,
      },
      T0,
    ),
  );

new RepoContract<StudentReportAr, StudentReportState, StudentReportRepo>({
  name: 'StudentReportJsonRepo',
  real: (path) => new StudentReportJsonRepo(path),
  fake: () => new StudentReportRepoFake(),
  sample: (uuid) => begun(uuid),
  restore: StudentReportAr.restore,
}).describe();

test('выборки: ждущие polis и записи одного дня', async () => {
  using tmp = TempDir.create('student-report-repo-');
  const repo = new StudentReportJsonRepo(join(tmp.path, 'reports.json'));
  const [pending, sent, erasing] = [
    begun(testUuid('pending')),
    begun(testUuid('sent')),
    begun(testUuid('erasing'), '2026-12-28'),
  ];
  expectOk(sent.settleReport('sent', T0));
  expectOk(erasing.askErase(testUuid('user'), T0));
  for (const ar of [pending, sent, erasing]) await repo.save(ar);

  const ids = (list: StudentReportAr[]) => list.map((it) => it.uuid);
  expect(ids(await repo.findAwaitingPolis())).toStrictEqual([
    pending.uuid,
    erasing.uuid,
  ]);
  expect(ids(await repo.findByDay(DAY))).toStrictEqual([
    pending.uuid,
    sent.uuid,
  ]);
});
