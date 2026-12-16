import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import type { Caller } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import type { StreamUser } from '../../stream.module';
import { GetStudentIdleUc } from './get-student-idle.uc';
import {
  admin,
  DAY,
  done,
  issued,
  makeEnv,
  mentor,
  OTHER_STREAM,
  owner,
  REQ,
  STEP_1,
  STEP_2,
  STREAM,
  STUDENT,
  stranger,
  streamOf,
  studentState,
  T0,
  USER,
} from './student-uc.fixture';

// Д-14: простой записи одним чтением — сам студент и ментор потока видят
// одно и то же; правило «ждёт ли дело» — `StudentAr` (Д-4), факты — как у
// обхода; прогресс и текущий шаг — по снимку потока фикстуры. Д-18 (Ф5):
// прогноз цепочки срока — `StudentAr.lapseOutlook` (Д-14), здесь — проводка.

const NOW = T0 + 9 * DAY;
const HOUR = 60 * 60 * 1000;
/** Последняя активность — `T0 + DAY`; срок 30: обход 19:00 UTC того дня, когда простой дойдёт до срока. */
const WARN_AT = T0 + 31 * DAY + 9 * HOUR;
const RECORD_AT = WARN_AT + 4 * DAY;
const STUDENT_AT = T0 + 6 * DAY;
const MENTOR_AT = T0 + 8 * DAY;
const notices = [
  { kind: 'inactivity_warn_student' as const, sentAt: STUDENT_AT },
  { kind: 'inactivity_warn_mentor' as const, sentAt: MENTOR_AT },
];
const learner = (extra = {}) =>
  studentState('active', {
    currentStepId: STEP_2,
    steps: [done(STEP_1, T0, T0 + DAY), issued(STEP_2, T0 + DAY)],
    notices,
    ...extra,
  });

let env: ReturnType<typeof makeEnv>;
const read = (caller: Caller<StreamUser> = owner, streamId = STREAM) =>
  new GetStudentIdleUc(env.deps, StreamModuleDef).handle(
    { streamId, studentId: STUDENT },
    caller,
    REQ,
  );

beforeEach(() => {
  env = makeEnv(NOW);
  env.seedStreams(streamOf('active'));
  env.seedStudents(learner());
});

describe('GetStudentIdleUc', () => {
  it('студент и ментор читают одно и то же: дни, оба дела ждут, отметки, прогресс, текущий шаг', async () => {
    const expected = {
      studentId: STUDENT,
      userId: USER,
      streamId: STREAM,
      days: 8,
      stalled: true,
      idle: true,
      studentNoticedAt: STUDENT_AT,
      mentorNoticedAt: MENTOR_AT,
      progress: { completed: 1, total: 2 },
      next: {
        projectId: '11111111-1111-4111-8111-111111111111',
        lessonId: '22222222-2222-4222-8222-222222222222',
        stepId: STEP_2,
        lessonTitle: 'Урок 1',
        lessonIndex: 1,
      },
      lapse: { warnAt: WARN_AT, warned: false, recordAt: RECORD_AT },
    };

    expect(expectOk(await read(owner))).toEqual(expected);
    expect(expectOk(await read(mentor))).toEqual(expected);
  });

  it('решение «Оставить» до срока — keep в ответе, дело ментора не ждёт', async () => {
    const keep = { at: NOW - DAY, until: NOW + 6 * DAY };
    env.seedStudents(learner({ mentorKeep: keep }));

    expect(expectOk(await read(mentor))).toMatchObject({
      stalled: true,
      idle: false,
      keep,
    });
  });

  it('ждёт итога — ни одно дело не ждёт, текущего шага нет', async () => {
    env.seedStudents(
      learner({ steps: [done(STEP_1), done(STEP_2)], currentStepId: STEP_2 }),
    );

    const idle = expectOk(await read());

    expect(idle).toMatchObject({
      stalled: false,
      idle: false,
      progress: { completed: 2, total: 2 },
    });
    expect(idle.next).toBeUndefined();
    expect(idle.lapse).toBeUndefined();
  });

  it('после предупреждения о записи — warned и дата предупреждения', async () => {
    const studentAt = T0 + 32 * DAY;
    env = makeEnv(T0 + 33 * DAY);
    env.seedStreams(streamOf('active'));
    env.seedStudents(learner({ lapseWarnings: { studentAt } }));

    expect(expectOk(await read(mentor)).lapse).toEqual({
      warnAt: studentAt,
      warned: true,
      recordAt: studentAt + 4 * DAY + 9 * HOUR,
    });
  });

  it('поток в наборе — без lapse', async () => {
    env.seedStreams(streamOf('enrollment'));

    expect(expectOk(await read()).lapse).toBeUndefined();
  });

  it.each([
    ['посторонний', stranger],
    ['администратор', admin],
  ])('%s — ACCESS_DENIED', async (_, caller) => {
    expectErr(await read(caller), 'ACCESS_DENIED');
  });

  it('запись другого потока — STUDENT_NOT_FOUND', async () => {
    expectErr(await read(owner, OTHER_STREAM), 'STUDENT_NOT_FOUND');
  });

  it('потока нет — STREAM_NOT_FOUND', async () => {
    env = makeEnv(NOW);
    env.seedStudents(learner());

    expectErr(await read(), 'STREAM_NOT_FOUND');
  });
});
