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

test('файл v0.39.0 читается: ждущие polis и записи одного дня', async () => {
  using tmp = TempDir.create('student-report-repo-');
  const path = join(tmp.path, 'reports.json');
  const row = (name: string, report: object, day = DAY) => ({
    ...begun(testUuid(name), day).snapshot(),
    report,
  });
  const askedBy = testUuid('user');
  const [pending, sent, erasing, erased] = [
    row('pending', { status: 'pending' }),
    row('sent', { status: 'sent' }),
    row('erasing', { status: 'erasing', askedBy }, '2026-12-28'),
    row('erased', { status: 'erased', askedBy }),
  ];
  await Bun.write(path, JSON.stringify([pending, sent, erasing, erased]));
  const repo = new StudentReportJsonRepo(path);

  const rows = (list: StudentReportAr[]) =>
    list.map((it) => it.snapshot() as unknown);
  expect(rows(await repo.findAwaitingPolis())).toEqual([pending, erasing]);
  expect(rows(await repo.findByDay(DAY))).toEqual([pending, sent, erased]);
});
