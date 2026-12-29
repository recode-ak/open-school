import { describe, expect, it } from 'bun:test';
import { join } from 'node:path';
import {
  type CreateStudentReport,
  StudentReportAr,
  type StudentReportState,
} from '@o-scl/domain/stream';
import { expectOk, RepoContract, TempDir, testUuid } from 'dmg-core/testing';
import type { StudentReportRepo } from '../student-report/student-report.repo';
import { StudentReportRepoFake } from '../student-report/student-report.repo.fake';
import { StudentReportJsonRepo } from './student-report.json-repo';

// Отметки о записях дней студентов — два файла: `streams/student-reports.json`
// (день в цели учебного проекта; его читает и v0.40.0) и
// `streams/student-goal-reports.json` (остальное). Контракт репозитория — набор
// `RepoContract` (D-128), для каждого рода свой.

const T0 = Date.UTC(2026, 11, 29, 19);
const DAY = '2026-12-29';
const begun = (
  uuid: string,
  kind: CreateStudentReport['kind'] = 'projectDay',
  day = DAY,
) => {
  const about = {
    uuid,
    studentId: testUuid('student'),
    streamId: testUuid('stream'),
    goalId: testUuid('goal'),
    day,
  };
  return expectOk(
    StudentReportAr.create(
      kind === 'projectDay'
        ? { ...about, kind, projectId: testUuid('project') }
        : { ...about, kind },
      T0,
    ),
  );
};

for (const kind of ['projectDay', 'studentDay'] as const) {
  new RepoContract<StudentReportAr, StudentReportState, StudentReportRepo>({
    name: `StudentReportJsonRepo — ${kind}`,
    real: (path) =>
      new StudentReportJsonRepo(
        kind === 'projectDay'
          ? { projectDays: path, studentGoals: `${path}.other` }
          : { projectDays: `${path}.other`, studentGoals: path },
      ),
    fake: () => new StudentReportRepoFake(),
    sample: (uuid) => begun(uuid, kind),
    restore: StudentReportAr.restore,
  }).describe();
}

describe('StudentReportJsonRepo — два файла', () => {
  const open = (dir: string) => {
    const files = {
      projectDays: join(dir, 'reports.json'),
      studentGoals: join(dir, 'goal-reports.json'),
    };
    return { files, repo: new StudentReportJsonRepo(files) };
  };
  const row = (name: string, report: object, day = DAY) => {
    const { kind: _, ...earlier } = begun(
      testUuid(name),
      'projectDay',
      day,
    ).snapshot();
    return { ...earlier, report };
  };
  const rows = (list: StudentReportAr[]) =>
    list.map((it) => it.snapshot() as unknown);
  const uuids = async (path: string) =>
    ((await Bun.file(path).json()) as { uuid: string }[]).map((it) => it.uuid);

  it('прежний файл читается без рода: ждущие polis и записи одного дня', async () => {
    using tmp = TempDir.create('student-report-repo-');
    const { files, repo } = open(tmp.path);
    const askedBy = testUuid('user');
    const [pending, sent, erasing, erased] = [
      row('pending', { status: 'pending' }),
      row('sent', { status: 'sent' }),
      row('erasing', { status: 'erasing', askedBy }, '2026-12-28'),
      row('erased', { status: 'erased', askedBy }),
    ];
    await Bun.write(
      files.projectDays,
      JSON.stringify([pending, sent, erasing, erased]),
    );

    expect(rows(await repo.findAwaitingPolis())).toEqual([pending, erasing]);
    expect(rows(await repo.findByDay(DAY))).toEqual([pending, sent, erased]);
  });

  it('день проекта — в прежний файл, день цели студента — в новый; читаются вместе', async () => {
    using tmp = TempDir.create('student-report-repo-');
    const { files, repo } = open(tmp.path);
    const [project, student] = [testUuid('in-project'), testUuid('in-goal')];

    await repo.save(begun(project));
    await repo.save(begun(student, 'studentDay'));

    expect(await uuids(files.projectDays)).toEqual([project]);
    expect(await uuids(files.studentGoals)).toEqual([student]);
    for (const found of [
      await repo.findByDay(DAY),
      await repo.findAwaitingPolis(),
    ]) {
      expect(found.map((it) => it.uuid)).toEqual([project, student]);
    }
  });

  it('незнакомый род от новой версии читается, polis не ждёт и остаётся на месте', async () => {
    using tmp = TempDir.create('student-report-repo-');
    const { files, repo } = open(tmp.path);
    const week = {
      ...begun(testUuid('week'), 'studentDay').snapshot(),
      kind: 'studentWeek',
    };
    await Bun.write(files.studentGoals, JSON.stringify([week]));

    await repo.save(begun(testUuid('day'), 'studentDay'));

    expect(rows(await repo.findAwaitingPolis())).toMatchObject([
      { uuid: testUuid('day') },
    ]);
    expect((await repo.findById(week.uuid))?.snapshot()).toEqual(week);
  });
});
