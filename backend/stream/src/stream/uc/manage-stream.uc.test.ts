import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import type { Result } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import { ActivateStreamUc } from './activate-stream.uc';
import { ArchiveStreamUc } from './archive-stream.uc';
import { CompleteStreamUc } from './complete-stream.uc';
import {
  makeEnv,
  mentor,
  moderator,
  otherMentor,
  REQ,
  STREAM,
  state,
  T0,
} from './stream-uc.fixture';

// Перенос `api/stream/{activate,complete,archive}-stream-uc.test.ts`.
// Общее: управляет ментор потока или модератор (Policy canManage), чужой ментор —
// ACCESS_DENIED, нет потока — STREAM_NOT_FOUND { streamId }.

/** Отказ с кодом: форма, общая для трёх команд (код сужает `expectErr`). */
type Failure<C extends string> = C extends string
  ? { code: C; kind: string; label: string; payload?: unknown }
  : never;

/** Итог любой из трёх команд: общие отказы проверяются одним кодом. */
type Outcome = Result<unknown, Failure<'ACCESS_DENIED' | 'STREAM_NOT_FOUND'>>;

let env: ReturnType<typeof makeEnv>;
const activate = () => new ActivateStreamUc(env.deps, StreamModuleDef);
const complete = (deps = env.deps) =>
  new CompleteStreamUc(deps, StreamModuleDef);
const archive = () => new ArchiveStreamUc(env.deps, StreamModuleDef);
const input = { streamId: STREAM };

beforeEach(() => {
  env = makeEnv();
});

const statusOf = () => env.streams.restoredOrThrow(STREAM).snapshot().status;

describe.each([
  ['activateStream', activate, 'enrollment'],
  ['completeStream', complete, 'active'],
  ['archiveStream', archive, 'completed'],
] as const)('%s — права и поиск', (_, makeUc, from) => {
  beforeEach(() => env.streams.seed(state(from)));

  it('чужой ментор — ACCESS_DENIED, статус не меняется', async () => {
    const res = (await makeUc().handle(input, otherMentor, REQ)) as Outcome;

    expectErr(res, 'ACCESS_DENIED');
    expect(statusOf()).toBe(from);
    expect(env.streams.saved).toEqual([]);
  });

  it('потока нет — STREAM_NOT_FOUND { streamId }', async () => {
    const other = '99999999-9999-4999-8999-999999999999';
    const res = (await makeUc().handle(
      { streamId: other },
      mentor,
      REQ,
    )) as Outcome;

    const error = expectErr(res, 'STREAM_NOT_FOUND');
    expect(error.payload).toEqual({ streamId: other });
  });
});

describe('ActivateStreamUc', () => {
  it('enrollment → active, запись сохранена: запустил модератор — он и записан', async () => {
    env.streams.seed(state('enrollment'));

    expectOk(await activate().handle(input, moderator, REQ));

    expect(statusOf()).toBe('active');
    expect(env.streams.saved).toHaveLength(1);
    expect(env.streams.saved[0]).toMatchObject({
      launchedBy: moderator.subject().uuid,
    });
  });

  it('из active — STREAM_NOT_ENROLLING, студенты не тронуты, ничего не записано', async () => {
    env.streams.seed(state('active'));

    const res = await activate().handle(input, mentor, REQ);

    expectErr(res, 'STREAM_NOT_ENROLLING');
    expect(env.students.saved).toEqual([]);
    expect(env.streams.saved).toEqual([]);
  });
});

describe('CompleteStreamUc', () => {
  beforeEach(() => env.streams.seed(state('active')));

  it('из enrollment — STREAM_NOT_ACTIVE, ничего не записано, события нет', async () => {
    env.streams.seed(state('enrollment'));

    const res = await complete().handle(input, mentor, REQ);

    expectErr(res, 'STREAM_NOT_ACTIVE');
    expect(env.streams.saved).toEqual([]);
    expect(env.ctx.published).toEqual([]);
  });
});

// Срок жизни темы: UC переводит «через N дней» в начало дня школы
// (`SchoolDay`, зона Asia/Oral = UTC+5), Ar получает готовый момент. T0 —
// 2026-06-01 10:00 UTC, у школы это 15:00 того же дня.
describe('CompleteStreamUc — тема потока', () => {
  const HANDLE = '-1001234567890:42';
  /** Начало 2026-06-08 по школе (T0 + 7 дней): 19:00 UTC накануне. */
  const REMOVE_AT = Date.UTC(2026, 5, 7, 19);

  beforeEach(() =>
    env.streams.seed(state('active', { topic: { handle: HANDLE } })),
  );

  it('завершил модератор — он и записан; тема жива: completedAt — сейчас, topic.removeAt — начало дня школы через topicLifetimeDays', async () => {
    expectOk(await complete().handle(input, moderator, REQ));

    expect(env.streams.restoredOrThrow(STREAM).snapshot()).toMatchObject({
      status: 'completed',
      completedAt: T0,
      completedBy: moderator.subject().uuid,
      topic: { handle: HANDLE, removeAt: REMOVE_AT },
    });
  });

  it('срок берётся из настройки школы, а не зашит: 3 дня → начало 2026-06-04', async () => {
    expectOk(
      await complete({ ...env.deps, topicLifetimeDays: 3 }).handle(
        input,
        mentor,
        REQ,
      ),
    );

    expect(env.streams.restoredOrThrow(STREAM).snapshot().topic).toEqual({
      handle: HANDLE,
      removeAt: Date.UTC(2026, 5, 3, 19),
    });
  });
});

describe('ArchiveStreamUc', () => {
  it('completed → archived', async () => {
    env.streams.seed(state('completed'));

    expectOk(await archive().handle(input, mentor, REQ));

    expect(statusOf()).toBe('archived');
  });

  it('из enrollment — STREAM_NOT_COMPLETED, статус не меняется', async () => {
    env.streams.seed(state('enrollment'));

    const res = await archive().handle(input, mentor, REQ);

    expectErr(res, 'STREAM_NOT_COMPLETED');
    expect(statusOf()).toBe('enrollment');
  });
});
