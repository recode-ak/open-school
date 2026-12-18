import { describe, expect, test } from 'bun:test';
import { GetStreamUcDef, StreamErrors } from '@o-scl/domain/stream/contract';
import { StreamCardScreenDef } from '@o-scl/ui';
import { err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  streamId,
  streamOf,
} from '../streams-world.test-kit';
import { ReturnDeclinedNotificationCode } from './return-declined.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код уведомления «Просьба вернуться не принята» (событие `returnDeclined`):
// название потока — из `getStream` от имени человека (отказ — без названия:
// отказ ментора важнее названия), причина — из payload как есть. Ссылка —
// карточка этого потока: попроситься снова можно там.

const STREAM = streamId(1);
const REASON = 'Поток ушёл далеко вперёд — приходи в весенний.';

const payload = {
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  reason: REASON,
} as const;

const code = new ReturnDeclinedNotificationCode();

describe('returnDeclined — данные', () => {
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

  test('отказ getStream — без названия, причина есть', async () => {
    const stub = new ReadStub().answer(
      GetStreamUcDef,
      err(StreamErrors.NOT_FOUND.make({ streamId: STREAM })),
    );

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect(result).toStrictEqual(ok({ reason: REASON }));
  });
});

describe('returnDeclined — ссылка', () => {
  test('одна ссылка — карточка этого потока: попроситься снова', () => {
    expect(code.links(undefined, payload)).toEqual([
      StreamCardScreenDef.at({ streamId: STREAM }),
    ]);
  });
});
