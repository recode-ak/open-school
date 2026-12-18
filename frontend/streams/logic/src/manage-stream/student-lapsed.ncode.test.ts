import { describe, expect, test } from 'bun:test';
import {
  GetGroupStandingUcDef,
  GetStreamUcDef,
  GetStudentIdleUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { NO_PAUSE } from '@o-scl/domain/stream/testing';
import { ReturnRequestConfirmScreenDef, StreamCardScreenDef } from '@o-scl/ui';
import { CoreErrors, err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  streamId,
  streamOf,
} from '../streams-world.test-kit';
import { StudentLapsedNotificationCode } from './student-lapsed.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код сообщения студенту «Ты перестал учиться…» (событие `abandoned`, адресат
// — `listAbandonmentRecipients`, только у записи платформы): название потока
// — от имени студента (отказ — без него). Была пауза в простое — дни без пауз и
// её последний день из `getStudentIdle` (К4) для строки «не считая паузы»;
// не было или отказ чтения — без них. Основание остаться в группе — от имени
// студента (`getGroupStanding`): нет — строка о выводе (SC-2, К-13); отказ
// чтения — без строки. Ссылки — подтверждение просьбы и карточка потока.

const STREAM = streamId(1);

const payload = {
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  who: 'platform',
  cause: 'inactivity',
} as const;

const code = new StudentLapsedNotificationCode();

const load = (stub: ReadStub) =>
  code.load(stub.notificationContext({ place: PLACE, payload }));

/** Ответ `getStudentIdle` ушедшей записи (К4): дни без пауз; `extra` — пауза в простое. */
const idleOf = (extra: Record<string, unknown> = {}) => ({
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  days: 34,
  stalled: false,
  idle: false,
  progress: { completed: 3, total: 12 },
  pause: NO_PAUSE,
  ...extra,
});

const stubOf = (idle: Record<string, unknown> = {}) =>
  new ReadStub()
    .answer(GetStreamUcDef, ok(streamOf(1, { title: 'Поток 1' })))
    .answer(GetStudentIdleUcDef, ok(idleOf(idle)))
    .answer(GetGroupStandingUcDef, ok({ hasBasis: true }));

describe('studentLapsed — данные и ссылка', () => {
  test('Н-3. поток — от имени студента; ссылки — подтверждение просьбы вернуться (SC-2) и карточка потока', async () => {
    const stub = stubOf();

    expect(await load(stub)).toEqual(
      ok({ streamTitle: 'Поток 1', leavesGroup: false }),
    );
    expect(stub.calls).toEqual([
      { uc: 'getStream', input: { streamId: STREAM } },
      {
        uc: 'getStudentIdle',
        input: { streamId: STREAM, studentId: CANDIDATE_RECORD },
      },
      { uc: 'getGroupStanding', input: {} },
    ]);
    expect(code.links(undefined, payload)).toEqual([
      ReturnRequestConfirmScreenDef.at({ streamId: STREAM }),
      StreamCardScreenDef.at({ streamId: STREAM }),
    ]);
  });

  test('Н-3. отказ чтения потока — данные без названия', async () => {
    const stub = stubOf().answer(
      GetStreamUcDef,
      err(CoreErrors.SERVER_INTERNAL.make()),
    );

    expect(await load(stub)).toEqual(ok({ leavesGroup: false }));
  });

  test('пауза в простое — дни без пауз и её последний день: «Занятий не было N дн., не считая паузы по …»', async () => {
    const stub = stubOf({ pauseInIdleLastDay: '2026-12-23' });

    expect(await load(stub)).toEqual(
      ok({
        streamTitle: 'Поток 1',
        days: 34,
        pauseLastDay: '2026-12-23',
        leavesGroup: false,
      }),
    );
  });

  test('отказ чтения простоя — без строки дней, сообщение уходит', async () => {
    const stub = stubOf().answer(
      GetStudentIdleUcDef,
      err(StudentErrors.NOT_FOUND.make()),
    );

    expect(await load(stub)).toEqual(
      ok({ streamTitle: 'Поток 1', leavesGroup: false }),
    );
  });

  test('основания остаться в группе нет — строка о выводе (SC-2, К-13)', async () => {
    const stub = stubOf().answer(
      GetGroupStandingUcDef,
      ok({ hasBasis: false }),
    );

    expect(await load(stub)).toEqual(
      ok({ streamTitle: 'Поток 1', leavesGroup: true }),
    );
  });

  test('отказ чтения основания — без строки о группе, сообщение уходит', async () => {
    const stub = stubOf().answer(
      GetGroupStandingUcDef,
      err(CoreErrors.SERVER_INTERNAL.make()),
    );

    expect(await load(stub)).toEqual(ok({ streamTitle: 'Поток 1' }));
  });
});
