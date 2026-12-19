import { describe, expect, test } from 'bun:test';
import { GetStreamUcDef, StreamErrors } from '@o-scl/domain/stream/contract';
import { err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { streamId, streamOf, VIEWER } from '../learning-world.test-kit';
import { WaitNoticedNotificationCode } from './wait-noticed.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код вести ждущему (`waitNoticed`, SC-4): чего ждёт, первое ли напоминание
// и сутки — из payload события как есть; название потока — из `getStream`
// от имени человека, отказ — весть без названия. Тексты шести видов —
// снимки примеров (`open-school-bot.preview.test.ts`, `waitNoticed`).

const STREAM = streamId(1);

const payload = {
  studentId: '00000000-0000-4000-8000-0000000e1001',
  userId: VIEWER,
  streamId: STREAM,
  what: 'return',
  first: false,
  days: 10,
} as const;

const code = new WaitNoticedNotificationCode();

describe('waitNoticed — данные', () => {
  test('что, первое ли и сутки — из payload, название — из getStream этого потока', async () => {
    const stub = new ReadStub().answer(GetStreamUcDef, ok(streamOf(1)));

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect(result).toStrictEqual(
      ok({ what: 'return', first: false, days: 10, streamTitle: 'Поток 1' }),
    );
    expect(stub.calls).toContainEqual({
      uc: 'getStream',
      input: { streamId: STREAM },
    });
  });

  test('поток не прочитался — весть без названия', async () => {
    const stub = new ReadStub().answer(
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
});
