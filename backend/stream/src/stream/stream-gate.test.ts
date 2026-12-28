import { beforeEach, describe, expect, it } from 'bun:test';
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

describe('StreamGate: действие студента', () => {
  it('получает поток, какой он сейчас', async () => {
    env.seedStreams(streamOf('active'));

    const seen = expectOk(
      await gate.enter(STREAM, uow(), (now) => ok(now.view().status)),
    );
    expect(seen).toBe('active');
  });

  it('потока уже нет — «данные изменились», ничего не записано', async () => {
    expectErr(await gate.enter(OTHER, uow(), apply), 'VERSION_CONFLICT');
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
});

describe('StreamGate: очередь', () => {
  it('второй проход ждёт первого и видит записанное им', async () => {
    const first = env.streams.restoredOrThrow(STREAM);
    const work = uow();
    const [, seen] = await Promise.all([
      gate.enter(STREAM, work, () => {
        const launched = first.activate(MENTOR_ID, T0);
        work.register(first, env.streams);
        return launched;
      }),
      gate.enter(STREAM, uow(), (now) => ok(now.view().status)),
    ]);

    expect(expectOk(seen)).toBe('active');
  });
});
