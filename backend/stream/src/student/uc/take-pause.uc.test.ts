import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import type { Caller } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import type { StreamUser } from '../../stream.module';
import {
  anonymous,
  DAY,
  issued,
  makeEnv,
  mentor,
  OTHER_STREAM,
  owner,
  REQ,
  STEP_1,
  STREAM,
  STUDENT,
  stranger,
  streamOf,
  studentState,
  T0,
  USER,
} from './student-uc.fixture';
import { TakePauseUc } from './take-pause.uc';

// «Взять паузу» — только сам студент (`canPause`, `callers: ['user']`);
// срок `term` → дни (`PauseTermVo`), день школы — зона фикстуры Asia/Oral
// (UTC+5); правило, отказы и предел — `StudentAr.takePause`
// (`student.ar.pause.test.ts`); здесь — проводка, допуск и коды.

const NOW = T0 + 3 * DAY; // 4.06 15:00 школы
const learner = (extra = {}) =>
  studentState('active', { steps: [issued(STEP_1)], ...extra });

let env: ReturnType<typeof makeEnv>;
const take = (
  input: { term?: string; seenUntil?: number; streamId?: string } = {},
  caller: Caller<StreamUser> = owner,
) =>
  new TakePauseUc(env.deps, StreamModuleDef).handle(
    { streamId: STREAM, studentId: STUDENT, term: '1w', ...input },
    caller,
    REQ,
  );
const stored = () => env.students.restoredOrThrow(STUDENT).snapshot();
const untouched = () => {
  expect(env.students.saved).toEqual([]);
  expect(env.ctx.published).toEqual([]);
};

beforeEach(() => {
  env = makeEnv(NOW);
  env.seedStreams(streamOf('active'));
  env.seedStudents(learner());
});

describe('TakePauseUc — сам студент берёт паузу', () => {
  it('«1w»: пауза до начала дня школы через 7 дней, запись и событие pauseTaken', async () => {
    const until = Date.UTC(2026, 5, 10, 19); // 11.06 00:00 школы

    expect(expectOk(await take())).toEqual({
      result: 'taken',
      until,
      lastDay: '2026-06-10',
    });
    expect(stored().pauses).toEqual([{ takenAt: NOW, until, extensions: 0 }]);
    expect(env.ctx.published.map((e) => [e.name, e.payload])).toEqual([
      [
        'stream.student.pauseTaken',
        {
          studentId: STUDENT,
          userId: USER,
          streamId: STREAM,
          until,
          lastDay: '2026-06-10',
          number: 1,
        },
      ],
    ]);
  });
});

describe('TakePauseUc — продление', () => {
  it('видел нынешний конец (seenUntil) — продление той же паузы, pauseExtended', async () => {
    const until = Date.UTC(2026, 5, 7, 19); // 8.06 00:00 школы
    env.seedStudents(
      learner({ pauses: [{ takenAt: NOW - DAY, until, extensions: 0 }] }),
    );

    expect(expectOk(await take({ seenUntil: until }))).toEqual({
      result: 'extended',
      until: Date.UTC(2026, 5, 14, 19),
      lastDay: '2026-06-14',
    });
    expect(env.ctx.published.map((e) => e.name)).toEqual([
      'stream.student.pauseExtended',
    ]);
  });
});

describe('TakePauseUc — допуск и вход', () => {
  it('запись другого потока — STUDENT_NOT_FOUND, запись не тронута', async () => {
    env.seedStudents(learner({ streamId: OTHER_STREAM }));

    expectErr(await take(), 'STUDENT_NOT_FOUND');
    untouched();
  });

  it.each([
    ['ментор потока', mentor],
    ['чужой человек', stranger],
  ])('%s — ACCESS_DENIED, запись не тронута', async (_, caller) => {
    expectErr(await take({}, caller), 'ACCESS_DENIED');
    untouched();
  });

  it('гость — отказ до запуска (callers), запись не тронута', async () => {
    expectErr(await take({}, anonymous), 'UNAUTHORIZED');
    untouched();
  });

  it('срок вне границ — INPUT_VALIDATION', async () => {
    expectErr(await take({ term: '13w' }), 'INPUT_VALIDATION');
    untouched();
  });
});
