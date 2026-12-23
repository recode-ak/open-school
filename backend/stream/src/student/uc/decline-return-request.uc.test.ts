import { beforeEach, describe, expect, it } from 'bun:test';
import {
  DeclineReturnRequestUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import type { Caller } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import * as v from 'valibot';
import type { StreamUser } from '../../stream.module';
import { DeclineReturnRequestUc } from './decline-return-request.uc';
import {
  DAY,
  makeEnv,
  mentor,
  moderator,
  OTHER_STREAM,
  otherMentor,
  owner,
  REQ,
  STREAM,
  STUDENT,
  streamOf,
  studentState,
  T0,
  USER,
} from './student-uc.fixture';

// Отказ ментора по просьбе вернуться: только ментор потока
// (`canDecideRequest`), только ждущая просьба; причина — обязательна, как у
// отказа заявки. Запись остаётся «ушёл»; событие returnDeclined с причиной.

const NOW = T0 + 32 * DAY;
const ASKED = T0 + 30 * DAY;
const LEFT_AT = T0 + 10 * DAY;
const REASON = 'Поток ушёл далеко вперёд — приходи в весенний.';

let env: ReturnType<typeof makeEnv>;
const uc = () => new DeclineReturnRequestUc(env.deps, StreamModuleDef);
const decline = (
  caller: Caller<StreamUser> = mentor,
  input: { streamId?: string; studentId?: string; reason?: string } = {},
) =>
  uc().handle(
    { streamId: STREAM, studentId: STUDENT, reason: REASON, ...input },
    caller,
    REQ,
  );
const stored = () => env.students.restoredOrThrow(STUDENT).snapshot();
const asking = () =>
  studentState('abandoned', {
    abandonDetails: { who: 'self', cause: 'voluntary' },
    returnRequest: { at: ASKED, leftAt: LEFT_AT },
    updatedAt: ASKED,
  });

/** Ничего не записано и не опубликовано. */
const untouched = () => {
  expect(env.students.saved).toEqual([]);
  expect(env.ctx.published).toEqual([]);
};

beforeEach(() => {
  env = makeEnv(NOW);
  env.seedStreams(streamOf('active'));
  env.seedStudents(asking());
});

describe('DeclineReturnRequestUc', () => {
  it('ментор потока: отказ с причиной записан, статус «ушёл», событие returnDeclined с причиной', async () => {
    expect(expectOk(await decline())).toEqual({});

    expect(stored()).toMatchObject({
      status: 'abandoned',
      returnRequest: {
        at: ASKED,
        leftAt: LEFT_AT,
        declined: { at: NOW, reason: REASON },
      },
    });
    expect(env.ctx.published.map((e) => [e.name, e.payload])).toEqual([
      [
        'stream.student.returnDeclined',
        { studentId: STUDENT, userId: USER, streamId: STREAM, reason: REASON },
      ],
    ]);
  });

  it.each([
    ['модератор', moderator],
    ['ментор другого потока', otherMentor],
    ['сам ушедший', owner],
  ])('%s — ACCESS_DENIED, ничего не записано', async (_, caller) => {
    expectErr(await decline(caller), 'ACCESS_DENIED');
    untouched();
  });

  it('просьба уже решена (повтор) — STUDENT_RETURN_NOT_PENDING', async () => {
    expectOk(await decline());
    const afterFirst = stored();
    const published = env.ctx.published.length;

    expectErr(await decline(), 'STUDENT_RETURN_NOT_PENDING');

    expect(stored()).toEqual(afterFirst);
    expect(env.ctx.published).toHaveLength(published);
  });

  it('запись другого потока — STUDENT_NOT_FOUND; потока нет — STREAM_NOT_FOUND', async () => {
    env.seedStudents({ ...asking(), streamId: OTHER_STREAM });
    expectErr(await decline(), 'STUDENT_NOT_FOUND');
    expectErr(
      await decline(mentor, {
        streamId: '99999999-9999-4999-8999-999999999997',
      }),
      'STREAM_NOT_FOUND',
    );
    untouched();
  });

  describe('причина — обязательна (вход)', () => {
    it('пустая после обрезки — отказ валидации входа; края обрезаются', () => {
      const parse = (reason: string) =>
        v.safeParse(DeclineReturnRequestUcDef.input, {
          streamId: STREAM,
          studentId: STUDENT,
          reason,
        });

      expect(parse(' \n').success).toBe(false);
      expect(parse(`  ${REASON}  `).output).toMatchObject({ reason: REASON });
    });
  });
});
