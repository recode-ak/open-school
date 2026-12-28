import { describe, expect, test } from 'bun:test';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { StreamEnrollScreenDef } from '@o-scl/ui';
import { CoreErrors, err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  streamId,
  streamOf,
} from '../streams-world.test-kit';
import { EnrollmentDeclinedNotificationCode } from './enrollment-declined.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код уведомления студенту «Заявка отклонена» (событие `requestDeclined`):
// название потока — из `getStream` от имени студента, причина — из payload
// (`reason`, как ввёл ментор; экранирование и длина — вид и примеры). Получатель
// — сам студент из payload (`userId`). Ссылка — `streamEnroll` этого потока:
// заявку можно подать заново. Действий нет.

const STREAM = streamId(1);
const REASON = 'Нет мест в группе';

const payload = {
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  reason: REASON,
} as const;

const SILENT = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
const BROKEN = CoreErrors.SERVER_INTERNAL.make();

const code = new EnrollmentDeclinedNotificationCode();

describe('enrollmentDeclined — данные', () => {
  test('название потока — из getStream, причина — из payload без изменений', async () => {
    const stub = new ReadStub().answer(
      GetStreamUcDef,
      ok(streamOf(1, { status: 'active' })),
    );

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect(result).toStrictEqual(
      ok({ streamTitle: 'Поток 1', reason: REASON }),
    );
    expect(stub.calls).toContainEqual({
      uc: 'getStream',
      input: { streamId: STREAM },
    });
  });
});

describe('enrollmentDeclined — поток не прочитан', () => {
  const load = (error: typeof SILENT | typeof BROKEN) =>
    code.load(
      new ReadStub()
        .answer(GetStreamUcDef, err(error))
        .notificationContext({ place: PLACE, payload }),
    );

  test('polis молчит — уходит без названия, причина на месте', async () => {
    expect(await load(SILENT)).toStrictEqual(ok({ reason: REASON }));
  });

  test('прочий отказ — отказ уведомления', async () => {
    expect(await load(BROKEN)).toEqual(err(BROKEN));
  });
});

describe('enrollmentDeclined — ссылка', () => {
  test('одна ссылка — экран записи этого потока: можно подать заявку снова', () => {
    expect(code.links(undefined, payload)).toEqual([
      StreamEnrollScreenDef.at({ streamId: STREAM }),
    ]);
  });
});
