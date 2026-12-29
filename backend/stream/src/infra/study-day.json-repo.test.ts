import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { StudyDayAr, type StudyDayState } from '@o-scl/domain/stream';
import { expectOk, RepoContract, TempDir } from 'dmg-core/testing';
import type { StudyDayRepo } from '../study-day/study-day.repo';
import { StudyDayRepoFake } from '../study-day/study-day.repo.fake';
import { StudyDayJsonRepo } from './study-day.json-repo';

// Учебные дни потоков (`<dbDir>/streams/study-days.json`): массив снимков, одна
// запись на поток и день. Контракт репозитория — набор `RepoContract` (D-128).

const STREAM = 'a0000000-0000-4000-8000-000000000001';
const T0 = Date.UTC(2026, 11, 29, 17);

new RepoContract<StudyDayAr, StudyDayState, StudyDayRepo>({
  name: 'StudyDayJsonRepo',
  real: (path) => new StudyDayJsonRepo(path),
  fake: () => new StudyDayRepoFake(),
  sample: (uuid) =>
    expectOk(
      StudyDayAr.create({ uuid, streamId: STREAM, day: '2026-12-29' }, T0),
    ),
  restore: StudyDayAr.restore,
}).describe();

test('файл v0.39.0 читается: ждут начатые и ждущие стирания, прочих нет', async () => {
  using tmp = TempDir.create('study-day-repo-');
  const path = join(tmp.path, 'study-days.json');
  const reports = [
    undefined,
    { status: 'pending' },
    { status: 'sent' },
    { status: 'skipped' },
    { status: 'erasing', askedBy: STREAM },
    { status: 'erased', askedBy: STREAM },
  ];
  const rows = reports.map((report, n) => ({
    uuid: `a0000000-0000-4000-8000-00000000010${n}`,
    createdAt: T0,
    updatedAt: T0,
    version: 1,
    streamId: STREAM,
    day: '2026-12-29',
    summarySentAt: T0,
    ...(report && { report }),
  }));
  await Bun.write(path, JSON.stringify(rows));

  const found = await new StudyDayJsonRepo(path).findAwaitingPolis();

  expect(found.map((it) => it.snapshot() as unknown)).toStrictEqual([
    rows[1],
    rows[4],
  ]);
});

test('неделя, которая ждёт polis, — отдельно от дня того же понедельника', async () => {
  using tmp = TempDir.create('study-day-repo-');
  const path = join(tmp.path, 'study-days.json');
  const repo = new StudyDayJsonRepo(path);
  const monday = (n: number) =>
    expectOk(
      StudyDayAr.create(
        {
          uuid: `a0000000-0000-4000-8000-00000000020${n}`,
          streamId: STREAM,
          day: '2027-01-04',
        },
        T0,
      ),
    );
  const [week, day] = [monday(1), monday(2)];
  expectOk(week.beginWeekReport(T0));
  expectOk(day.beginReport(T0));
  await repo.save(week);
  await repo.save(day);

  const weeks = await repo.findWeeksAwaitingPolis();
  const days = await repo.findAwaitingPolis();

  expect(weeks.map((it) => it.uuid)).toEqual([week.uuid]);
  expect(days.map((it) => it.uuid)).toEqual([day.uuid]);
});
