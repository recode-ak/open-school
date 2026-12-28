import { describe, expect, it } from 'bun:test';
import { StreamAr, type StreamState } from '@o-scl/domain/stream';
import { expectOk, RepoContract, TempDir } from 'dmg-core/testing';
import type { StreamRepo } from '../stream/stream.repo';
import { StreamRepoFake } from '../stream/stream.repo.fake';
import { StreamJsonRepo } from './stream.json-repo';
import {
  contentSnapshot,
  MENTOR,
  MODULE,
  SCHOOL_A,
  START,
  STREAM_QUERIES,
  T0,
} from './stream-repo.fixture';

// Репозиторий потоков (`<dbDir>/streams/streams.json`): массив снимков.
// Контракт репозитория — набор `RepoContract` (D-128); выборки, зависящие от
// часов, спрашиваются на фиксированном `at`.

new RepoContract<StreamAr, StreamState, StreamRepo>({
  name: 'StreamJsonRepo',
  real: (path) => new StreamJsonRepo(path),
  fake: () => new StreamRepoFake(),
  sample: (uuid) =>
    expectOk(
      StreamAr.create(
        {
          uuid,
          schoolId: SCHOOL_A,
          number: 1,
          title: 'Поток',
          description: 'Описание',
          mentorId: MENTOR,
          moduleId: MODULE,
          startDate: START,
          contentSnapshot,
        },
        T0,
      ),
    ),
  restore: StreamAr.restore,
  queries: STREAM_QUERIES,
}).describe();

describe('StreamJsonRepo.exclusive', () => {
  it('второй проход не начинается, пока первый не кончился; сбой очередь не держит', async () => {
    using tmp = TempDir.create('stream-json-repo-');
    const repo = new StreamJsonRepo(tmp.path);
    const first = Promise.withResolvers<void>();
    const order: string[] = [];

    const passes = Promise.allSettled([
      repo.exclusive(async () => {
        order.push('первый вошёл');
        await first.promise;
        order.push('первый вышел');
        throw new Error('сбой');
      }),
      repo.exclusive(async () => {
        order.push('второй вошёл');
      }),
    ]);
    await Bun.sleep(1);
    expect(order).toEqual(['первый вошёл']);
    first.resolve();
    await passes;

    expect(order).toEqual(['первый вошёл', 'первый вышел', 'второй вошёл']);
  });
});
