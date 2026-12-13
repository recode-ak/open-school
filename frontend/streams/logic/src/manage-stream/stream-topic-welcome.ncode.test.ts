import { describe, expect, test } from 'bun:test';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { streamId, streamOf } from '../streams-world.test-kit';
import { StreamTopicWelcomeNotificationCode } from './stream-topic-welcome.ncode';

// Код приветствия в новой теме потока: название, момент старта и место — из
// `getStream` по `streamId` события (читает система: получателя-человека у
// места нет, D-UI-143); день и время старта — по зоне школы, которую код
// получает при сборке (старт потока — в зоне школы). Формат дня — у вида.
// Данные видит вся группа: ссылок нет (UI-41).

const STREAM = streamId(1);
const payload = { streamId: STREAM } as const;

const code = new StreamTopicWelcomeNotificationCode('Asia/Oral');

/** 30.09.2026 20:00 UTC — в зоне школы (UTC+5) уже 1 октября, 01:00. */
const LATE_START = Date.UTC(2026, 8, 30, 20);

describe('streamTopicWelcome — данные', () => {
  test('название и место — из getStream по streamId события; день и время старта — по зоне школы, а не UTC', async () => {
    const stub = new ReadStub().answer(
      GetStreamUcDef,
      ok(streamOf(1, { startDate: LATE_START, venue: 'ул. Щукина, 5' })),
    );

    const result = await code.load({
      payload,
      read: stub.read,
      plugs: stub.plugs,
    });

    expect(result).toEqual(
      ok({
        streamTitle: 'Поток 1',
        startDay: '2026-10-01',
        startTime: '01:00 (UTC+5)',
        venue: 'ул. Щукина, 5',
      }),
    );
    expect(stub.calls).toEqual([
      { uc: 'getStream', input: { streamId: STREAM } },
    ]);
  });

  test('места нет — ключа venue нет', async () => {
    const stub = new ReadStub().answer(GetStreamUcDef, ok(streamOf(1)));

    const result = await code.load({
      payload,
      read: stub.read,
      plugs: stub.plugs,
    });

    expect(result.ok && 'venue' in result.value).toBe(false);
  });
});
