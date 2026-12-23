import { describe, expect, test } from 'bun:test';
import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { NO_PAUSE } from '@o-scl/domain/stream/testing';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { usersFound } from '@o-scl/fe-app/testing';
import { ProfileScreenDef } from '@o-scl/ui';
import { CoreErrors, err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  CANDIDATE_NAME,
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  candidateProfile,
  streamId,
  streamOf,
} from '../streams-world.test-kit';
import { LapseReportedNotificationCode } from './lapse-reported.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код предупреждения ментору «скоро запишем „перестал учиться“» (событие
// `lapseReported`): имя студента (`getUsersByIds`) и название потока
// (`getStream`) — от имени ментора; дни — из payload. Отказ чтения или
// профиля нет — поля нет (представление пишет «Студент», текст без
// названия): предупреждение важнее украшения. Была пауза в простое —
// её последний день из `getStudentIdle` от имени ментора (отказ — без него).
// Ссылка — профиль студента.

const STREAM = streamId(1);

const payload = {
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  days: 32,
} as const;

const code = new LapseReportedNotificationCode();

/** Ответ `getStudentIdle`: простой идёт, ментору сообщено. */
const idleOf = (extra: Record<string, unknown> = {}) => ({
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  days: 32,
  stalled: false,
  idle: true,
  progress: { completed: 3, total: 12 },
  pause: NO_PAUSE,
  ...extra,
});

const stubOf = () =>
  new ReadStub()
    .answer(GetStreamUcDef, ok(streamOf(1, { title: 'Поток 1' })))
    .answer(GetUsersByIdsUcDef, usersFound(candidateProfile()))
    .answer(GetStudentIdleUcDef, ok(idleOf()));

const load = (stub: ReadStub) =>
  code.load(stub.notificationContext({ place: PLACE, payload }));

describe('lapseReported — данные и ссылка', () => {
  test('Н-2. имя и поток — от имени ментора, дни — из payload; ссылка — профиль студента', async () => {
    const stub = stubOf();

    const loaded = await load(stub);

    expect(loaded).toEqual(
      ok({ studentName: CANDIDATE_NAME, streamTitle: 'Поток 1', days: 32 }),
    );
    expect(stub.calls).toContainEqual({
      uc: 'getUsersByIds',
      input: { userIds: [CANDIDATE_USER] },
    });
    expect(code.links(undefined, payload)).toEqual([
      ProfileScreenDef.at({ userId: CANDIDATE_USER }),
    ]);
  });

  test.each([
    { when: 'профиля нет', answer: usersFound() },
    {
      when: 'отказ чтения профилей',
      answer: err(CoreErrors.SERVER_INTERNAL.make()),
    },
  ])('Н-2. $when — данные без имени', async ({ answer }) => {
    const stub = stubOf().answer(GetUsersByIdsUcDef, answer);

    expect(await load(stub)).toEqual(ok({ streamTitle: 'Поток 1', days: 32 }));
  });

  test('Н-2. была пауза в простое — её последний день, чтение простоя — записи этого потока', async () => {
    const stub = stubOf().answer(
      GetStudentIdleUcDef,
      ok(idleOf({ pauseInIdleLastDay: '2026-12-23' })),
    );

    expect(await load(stub)).toEqual(
      ok({
        studentName: CANDIDATE_NAME,
        streamTitle: 'Поток 1',
        days: 32,
        pauseLastDay: '2026-12-23',
      }),
    );
    expect(stub.calls).toContainEqual({
      uc: 'getStudentIdle',
      input: { streamId: STREAM, studentId: CANDIDATE_RECORD },
    });
  });

  test('Н-2. отказ чтения простоя — без паузы, сообщение уходит', async () => {
    const stub = stubOf().answer(
      GetStudentIdleUcDef,
      err(StudentErrors.NOT_FOUND.make()),
    );

    expect(await load(stub)).toEqual(
      ok({ studentName: CANDIDATE_NAME, streamTitle: 'Поток 1', days: 32 }),
    );
  });

  test('Н-2. отказ чтения потока — данные без названия', async () => {
    const stub = stubOf().answer(
      GetStreamUcDef,
      err(CoreErrors.SERVER_INTERNAL.make()),
    );

    expect(await load(stub)).toEqual(
      ok({ studentName: CANDIDATE_NAME, days: 32 }),
    );
  });
});
