import { StudyDayAr, type StudyDayState } from '@o-scl/domain/stream';
import { expectOk, RepoContract } from 'dmg-core/testing';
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
