import { describe, expect, test } from 'bun:test';
import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { NO_PAUSE } from '@o-scl/domain/stream/testing';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { usersFound } from '@o-scl/fe-app/testing';
import { StudentCardScreenDef } from '@o-scl/ui';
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
import { LapseRecordedNotificationCode } from './lapse-recorded.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код сообщения ментору «Записали „перестал учиться“» (событие `abandoned`,
// адресат — `listAbandonmentRecipients`, поле `lapseMentorId`): имя студента,
// название потока и дни без занятий (`getStudentIdle`) — от имени ментора;
// отказ любого чтения — поля нет, сообщение уходит. Ссылка — карточка
// студента с выбывшими: выбывший без них скрыт.

const STREAM = streamId(1);

const payload = {
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  who: 'platform',
  cause: 'inactivity',
} as const;

const code = new LapseRecordedNotificationCode();

/** Ответ `getStudentIdle` после записи: простой не идёт, дни — на момент чтения. */
const IDLE = {
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  days: 34,
  stalled: false,
  idle: false,
  progress: { completed: 3, total: 12 },
  // Записан «перестал учиться» — паузу взять нельзя
  pause: {
    ...NO_PAUSE,
    offer: 'none' as const,
    noneReason: 'not_studying' as const,
  },
};

const stubOf = () =>
  new ReadStub()
    .answer(GetStreamUcDef, ok(streamOf(1, { title: 'Поток 1' })))
    .answer(GetUsersByIdsUcDef, usersFound(candidateProfile()))
    .answer(GetStudentIdleUcDef, ok(IDLE));

const load = (stub: ReadStub) =>
  code.load(stub.notificationContext({ place: PLACE, payload }));

describe('lapseRecorded — данные и ссылка', () => {
  test('Н-4. имя, поток и дни — от имени ментора; ссылка — карточка студента с выбывшими', async () => {
    const stub = stubOf();

    expect(await load(stub)).toEqual(
      ok({ studentName: CANDIDATE_NAME, streamTitle: 'Поток 1', days: 34 }),
    );
    expect(stub.calls).toContainEqual({
      uc: 'getStudentIdle',
      input: { streamId: STREAM, studentId: CANDIDATE_RECORD },
    });
    expect(code.links(undefined, payload)).toEqual([
      StudentCardScreenDef.at({
        streamId: STREAM,
        studentId: CANDIDATE_RECORD,
        showLeft: true,
      }),
    ]);
  });

  test('Н-4. была пауза в простое — её последний день рядом с днями', async () => {
    const stub = stubOf().answer(
      GetStudentIdleUcDef,
      ok({ ...IDLE, pauseInIdleLastDay: '2026-12-23' }),
    );

    expect(await load(stub)).toEqual(
      ok({
        studentName: CANDIDATE_NAME,
        streamTitle: 'Поток 1',
        days: 34,
        pauseLastDay: '2026-12-23',
      }),
    );
  });

  test('Н-4. отказ чтения простоя — данные без дней', async () => {
    const stub = stubOf().answer(
      GetStudentIdleUcDef,
      err(StudentErrors.NOT_FOUND.make()),
    );

    expect(await load(stub)).toEqual(
      ok({ studentName: CANDIDATE_NAME, streamTitle: 'Поток 1' }),
    );
  });

  test('Н-4. профиля нет, поток не прочитан — без имени и названия', async () => {
    const stub = stubOf()
      .answer(GetUsersByIdsUcDef, usersFound())
      .answer(GetStreamUcDef, err(CoreErrors.SERVER_INTERNAL.make()));

    expect(await load(stub)).toEqual(ok({ days: 34 }));
  });
});
