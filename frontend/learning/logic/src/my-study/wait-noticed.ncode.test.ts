import { describe, expect, test } from 'bun:test';
import {
  GetStreamUcDef,
  GetStudentWaitUcDef,
  STREAM_TASK_KINDS,
  StreamErrors,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { streamId, streamOf, VIEWER } from '../learning-world.test-kit';
import { WaitNoticedNotificationCode } from './wait-noticed.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код вести ждущему (`waitNoticed`, SC-4) на `task.task-mark.reminded` задачи
// записи: чего ждёт — по виду задачи, первое ли напоминание — из payload,
// сутки — `getStudentWait` своей записи от имени человека (уже не ждёт —
// вести нет); название потока — из `getStream`, отказ — весть без названия.
// Тексты шести видов — снимки примеров (`open-school-bot.preview.test.ts`,
// `waitNoticed`).

const STREAM = streamId(1);
const RECORD = '00000000-0000-4000-8000-0000000e1001';

/** Ментору снова напомнили о просьбе вернуться. */
const payload = {
  kind: STREAM_TASK_KINDS.returnRequest,
  key: RECORD,
  refs: { studentId: RECORD, userId: VIEWER, streamId: STREAM },
  executorId: '00000000-0000-4000-8000-0000000a1002',
  first: false,
};

const code = new WaitNoticedNotificationCode();

describe('waitNoticed — данные', () => {
  test('что — по виду задачи, первое ли — из payload, сутки — getStudentWait своей записи, название — getStream', async () => {
    const stub = new ReadStub()
      .answer(GetStudentWaitUcDef, ok({ days: 10 }))
      .answer(GetStreamUcDef, ok(streamOf(1)));

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect(result).toStrictEqual(
      ok({ what: 'return', first: false, days: 10, streamTitle: 'Поток 1' }),
    );
    expect(stub.calls).toEqual([
      { uc: 'getStudentWait', input: { studentId: RECORD, what: 'return' } },
      { uc: 'getStream', input: { streamId: STREAM } },
    ]);
  });

  test('поток не прочитался — весть без названия', async () => {
    const stub = new ReadStub()
      .answer(GetStudentWaitUcDef, ok({ days: 10 }))
      .answer(
        GetStreamUcDef,
        err(StreamErrors.NOT_FOUND.make({ streamId: STREAM })),
      );

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect(result).toStrictEqual(
      ok({ what: 'return', first: false, days: 10 }),
    );
  });

  test('запись уже не ждёт — отказ чтения: вести нет', async () => {
    const stub = new ReadStub().answer(
      GetStudentWaitUcDef,
      err(StudentErrors.NOT_WAITING.make()),
    );

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect(result.ok).toBe(false);
  });
});
