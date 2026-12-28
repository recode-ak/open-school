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

test('findAwaitingPolis — начатые и ждущие стирания, прочих нет', async () => {
  using tmp = TempDir.create('study-day-repo-');
  const repo = new StudyDayJsonRepo(join(tmp.path, 'study-days.json'));
  const marks: ((day: StudyDayAr) => unknown)[] = [
    () => undefined,
    (day) => day.beginReport(T0),
    (day) => [day.beginReport(T0), day.settleReport('sent', T0)],
    (day) => day.askErase(STREAM, T0),
  ];
  for (const [n, mark] of marks.entries()) {
    const uuid = `a0000000-0000-4000-8000-00000000010${n}`;
    const day = expectOk(
      StudyDayAr.create({ uuid, streamId: STREAM, day: '2026-12-29' }, T0),
    );
    mark(day);
    await repo.save(day);
  }

  const found = await repo.findAwaitingPolis();

  expect(found.map((it) => it.reportStatus())).toStrictEqual([
    'pending',
    'erasing',
  ]);
});
