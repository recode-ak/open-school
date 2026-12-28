import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamAr } from '@o-scl/domain/stream';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { ok } from 'dmg-core';
import { UnitOfWork } from 'dmg-core/app';
import { expectErr, expectOk } from 'dmg-core/testing';
import {
  BEGUN,
  MENTOR_ID,
  makeEnv,
  REQ,
  STREAM,
  streamOf,
  T0,
  withStep,
} from '../student/uc/student-uc.fixture';
import { StreamGate } from './stream-gate';

// Порядок событий целиком — тест сборки (`open-school-app.stream-polis.test.ts`);
// здесь — что именно проход считает устаревшим.

const OTHER = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

const LAUNCHING = { ...BEGUN, action: 'activate', by: MENTOR_ID } as const;

let env: ReturnType<typeof makeEnv>;
let gate: StreamGate;
let applied: number;
const apply = () => {
  applied++;
  return ok();
};
const uow = () => {
  const { outbox, clock } = env.deps.app;
  return new UnitOfWork({ outbox, clock, trace: REQ, module: StreamModuleDef });
};

beforeEach(() => {
  env = makeEnv();
  env.seedStreams(streamOf('enrollment'));
  env.seedStudents(withStep());
  gate = new StreamGate(env.deps);
  applied = 0;
});

const read = () => env.streams.restoredOrThrow(STREAM);
/** Чтения самого потока — каждое спрашивает polis — и где они случились. */
const watchReads = () => {
  const reads: ('в проходе' | 'снаружи')[] = [];
  let isInside = false;
  const { streams } = env;
  const { exclusive, findById } = streams;
  streams.exclusive = (task) =>
    exclusive.call(streams, async () => {
      isInside = true;
      try {
        return await task();
      } finally {
        isInside = false;
      }
    }) as never;
  streams.findById = (uuid) => {
    reads.push(isInside ? 'в проходе' : 'снаружи');
    return findById(uuid);
  };
  return reads;
};

describe('StreamGate: действие студента', () => {
  it('поток не менялся — получает прочитанный, заново не читает', async () => {
    const stream = read();
    const reads = watchReads();

    const seen = expectOk(await gate.enter(stream, uow(), (now) => ok(now)));

    expect(seen).toBe(stream);
    expect(reads).toEqual([]);
  });

  it('поток сменился — получает новый, прочитанный вне прохода', async () => {
    const stream = read();
    env.seedStreams(streamOf('active', { version: 1 }));
    const reads = watchReads();

    const seen = expectOk(
      await gate.enter(stream, uow(), (now) => ok(now.view().status)),
    );

    expect(seen).toBe('active');
    expect(reads).toEqual(['снаружи']);
  });

  it('поток меняется быстрее, чем читается, — «данные изменились»', async () => {
    const stream = read();
    env.seedStreams(streamOf('active', { version: 2 }));
    env.streams.findById = async () => stream;

    expectErr(await gate.enter(stream, uow(), apply), 'VERSION_CONFLICT');
    expect(applied).toBe(0);
  });

  it('поток ждёт polis — STREAM_POLIS_PENDING, ничего не записано', async () => {
    const stream = read();
    env.seedStreams(streamOf('enrollment', { begun: LAUNCHING, version: 1 }));

    expectErr(await gate.enter(stream, uow(), apply), 'STREAM_POLIS_PENDING');
    expect(applied).toBe(0);
  });

  it('потока уже нет — «данные изменились», ничего не записано', async () => {
    const gone = StreamAr.restore(streamOf('active', { uuid: OTHER }));

    expectErr(await gate.enter(gone, uow(), apply), 'VERSION_CONFLICT');
    expect(applied).toBe(0);
  });
});

describe('StreamGate: перемена потока', () => {
  /** Прочитать поток с отметками, дать случиться `between` и записать. */
  const change = async (between: () => void) => {
    const seen = await gate.marks(STREAM);
    const stream = env.streams.restoredOrThrow(STREAM);
    between();
    return gate.change({ stream, seen }, uow(), apply);
  };

  it('ничего не сменилось; чужой поток не мешает — записано', async () => {
    const other = withStep({ uuid: OTHER, streamId: OTHER, begun: BEGUN });

    expectOk(await change(() => env.seedStudents(other)));
    expect(applied).toBe(1);
  });

  it('действие студента началось — STREAM_STUDENTS_BEGUN', async () => {
    const begun = withStep({ begun: BEGUN, version: 1 });

    expectErr(
      await change(() => env.seedStudents(begun)),
      'STREAM_STUDENTS_BEGUN',
    );
    expect(applied).toBe(0);
  });

  it.each([
    ['запись изменилась', () => env.seedStudents(withStep({ version: 1 }))],
    ['запись появилась', () => env.seedStudents(withStep({ uuid: OTHER }))],
    [
      'поток изменился',
      () => env.seedStreams(streamOf('enrollment', { version: 1 })),
    ],
  ])('%s — «данные изменились», ничего не записано', async (_, between) => {
    expectErr(await change(between), 'VERSION_CONFLICT');
    expect(applied).toBe(0);
  });

  it('другая перемена потока ждёт polis — STREAM_POLIS_PENDING', async () => {
    const row = streamOf('enrollment', { begun: LAUNCHING, version: 1 });

    expectErr(await change(() => env.seedStreams(row)), 'STREAM_POLIS_PENDING');
    expect(applied).toBe(0);
  });

  it('свою начатую перемену завершает; поток заново не читает', async () => {
    env.seedStreams(streamOf('enrollment', { begun: LAUNCHING }));
    const reads = watchReads();

    expectOk(await change(() => {}));
    expect(applied).toBe(1);
    expect(reads).toEqual([]);
  });
});

describe('StreamGate: очередь', () => {
  it('второй проход ждёт первого и видит записанное им', async () => {
    const first = env.streams.restoredOrThrow(STREAM);
    const work = uow();
    const [, seen] = await Promise.all([
      gate.enter(first, work, () => {
        const launched = first.activate(MENTOR_ID, T0);
        work.register(first, env.streams);
        return launched;
      }),
      gate.enter(read(), uow(), (now) => ok(now.view().status)),
    ]);

    expect(expectOk(seen)).toBe('active');
  });

  it('два потока берут одно название сразу — занял первый', async () => {
    env.seedStreams(
      streamOf('enrollment'),
      streamOf('active', { uuid: OTHER, title: 'Зимний поток' }),
    );
    const claim = (uuid: string) => {
      const work = uow();
      const stream = env.streams.restoredOrThrow(uuid);
      expectOk(stream.edit({ title: 'Осенний поток' }, T0));
      return gate.claimTitle(stream, work, () => {
        work.register(stream, env.streams);
        return ok();
      });
    };

    const [first, second] = await Promise.all([claim(STREAM), claim(OTHER)]);

    expectOk(first);
    expectErr(second, 'STREAM_TITLE_TAKEN');
  });
});
