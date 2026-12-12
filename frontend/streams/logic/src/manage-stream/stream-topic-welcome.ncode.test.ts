import { describe, expect, test } from 'bun:test';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { START_DAY, streamId, streamOf } from '../streams-world.test-kit';
import { StreamTopicWelcomeNotificationCode } from './stream-topic-welcome.ncode';

// Код приветствия в новой теме потока: название, день и время старта по зоне
// школы и место — из `getStream` по `streamId` события (читает система:
// получателя-человека у места нет, D-UI-143). Формат дня — у вида. Данные
// видит вся группа: ссылок нет (UI-41).

const STREAM = streamId(1);
const payload = { streamId: STREAM } as const;

const code = new StreamTopicWelcomeNotificationCode();

describe('streamTopicWelcome — данные', () => {
  test('название, день и время старта, место — из getStream по streamId события', async () => {
    const stub = new ReadStub().answer(
      GetStreamUcDef,
      ok(streamOf(1, { venue: 'ул. Щукина, 5' })),
    );

    const result = await code.load({ payload, read: stub.read });

    expect(result).toEqual(
      ok({
        streamTitle: 'Поток 1',
        startDay: START_DAY,
        startTime: '19:00 (UTC+5)',
        venue: 'ул. Щукина, 5',
      }),
    );
    expect(stub.calls).toEqual([
      { uc: 'getStream', input: { streamId: STREAM } },
    ]);
  });

  test('места нет — ключа venue нет', async () => {
    const stub = new ReadStub().answer(GetStreamUcDef, ok(streamOf(1)));

    const result = await code.load({ payload, read: stub.read });

    expect(result.ok && 'venue' in result.value).toBe(false);
  });
});
