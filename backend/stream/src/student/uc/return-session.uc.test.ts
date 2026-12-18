import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import type { Caller } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import type { StreamUser } from '../../stream.module';
import { ReturnSessionUc } from './return-session.uc';
import {
  closedSession,
  MINUTE,
  makeEnv,
  OTHER_STREAM,
  openSession,
  owner,
  REQ,
  STREAM,
  STUDENT,
  stranger,
  streamOf,
  T0,
  withStep,
} from './student-uc.fixture';

// «Вернуть занятие» (окно — 3 часа от автозакрытия): Policy isSelf. Границы
// окна и выбор отказа — `StudentAr.returnSession`; здесь — вход, выход, сохранение
// и по одному тесту на каждый отказ Def.

const LAST = T0 + 10 * MINUTE;
const CLOSE_AT = LAST + 60 * MINUTE;
const autoClosed = () =>
  closedSession(T0, LAST, 'timeout', { lastActionAt: LAST });

let env: ReturnType<typeof makeEnv>;
const uc = () => new ReturnSessionUc(env.deps, StreamModuleDef);
const run = (caller: Caller<StreamUser> = owner, streamId = STREAM) =>
  uc().handle({ streamId, studentId: STUDENT }, caller, REQ);
const stored = () => env.students.restoredOrThrow(STUDENT).snapshot();
const seed = (...studySessions: ReturnType<typeof autoClosed>[]) =>
  env.seedStudents(withStep({ studySessions }));

beforeEach(() => {
  env = makeEnv(CLOSE_AT);
  env.seedStreams(streamOf('active'));
  seed(autoClosed());
});

describe('ReturnSessionUc', () => {
  it('возвращает автозакрытое занятие: в ответе — idleMinutes, занятие снова открыто', async () => {
    expect(expectOk(await run())).toEqual({ idleMinutes: 60 });

    const [returned] = stored().studySessions ?? [];
    expect(returned).toMatchObject({
      startedAt: T0,
      lastActionAt: CLOSE_AT,
      returned: true,
    });
    expect(returned?.endedAt).toBeUndefined();
    expect(env.students.saved).toHaveLength(1);
    expect(env.ctx.published).toEqual([]);
  });

  it('прошло больше 3 часов — STUDENT_RETURN_EXPIRED', async () => {
    env.ctx.setNow(CLOSE_AT + 180 * MINUTE + 1);
    expectErr(await run(), 'STUDENT_RETURN_EXPIRED');
    expect(env.students.saved).toEqual([]);
  });

  it('студента нет в потоке входа — STUDENT_NOT_FOUND', async () => {
    expectErr(await run(owner, OTHER_STREAM), 'STUDENT_NOT_FOUND');
  });
});

const OTHER_STUDENT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const OTHER_OPENED = CLOSE_AT - 20 * MINUTE;

describe('ReturnSessionUc — автосмена занятия', () => {
  it('занятие идёт в другом потоке — закрыто, выход с closedElsewhere, сначала сохранена другая запись', async () => {
    env.seedStreams(
      streamOf('active'),
      streamOf('active', { uuid: OTHER_STREAM }),
    );
    env.seedStudents(
      withStep({ studySessions: [autoClosed()] }),
      withStep({
        uuid: OTHER_STUDENT,
        streamId: OTHER_STREAM,
        studySessions: [openSession(OTHER_OPENED)],
      }),
    );

    expect(expectOk(await run())).toEqual({
      idleMinutes: 60,
      closedElsewhere: {
        streamId: OTHER_STREAM,
        startedAt: OTHER_OPENED,
        endedAt: CLOSE_AT,
        durationMinutes: 20,
        steps: 0,
      },
    });

    expect(env.students.saved.map((s) => s.uuid)).toEqual([
      OTHER_STUDENT,
      STUDENT,
    ]);
    expect(env.students.restoredOrThrow(OTHER_STUDENT).hasOpenSession()).toBe(
      false,
    );
    expect(env.ctx.published.map((e) => e.name)).toEqual([
      'stream.student.sessionClosed',
    ]);
  });
});

describe('ReturnSessionUc — права (isSelf)', () => {
  it('чужой студент — ACCESS_DENIED, запись не меняется', async () => {
    expectErr(await run(stranger), 'ACCESS_DENIED');
    expect(stored()).toEqual(withStep({ studySessions: [autoClosed()] }));
    expect(env.students.saved).toEqual([]);
  });
});

// Пауза в учёбе: возврат занятия кончает идущую паузу; ответ называет её
// последний день (без паузы поля нет — тест выше).
describe('ReturnSessionUc — на паузе', () => {
  it('ответ несёт pauseEnded с последним днём паузы школы', async () => {
    const until = Date.UTC(2026, 5, 7, 19); // 8.06 00:00 школы
    env.seedStudents(
      withStep({
        studySessions: [autoClosed()],
        pauses: [{ takenAt: LAST + 5 * MINUTE, until, extensions: 0 }],
      }),
    );

    expect(expectOk(await run())).toEqual({
      idleMinutes: 60,
      pauseEnded: { lastDay: '2026-06-07' },
    });
  });
});
