import { describe, expect, test } from 'bun:test';
import { GetStreamUcDef, StreamErrors } from '@o-scl/domain/stream/contract';
import { StudyHubScreenDef } from '@o-scl/ui';
import { err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { streamId, streamOf } from '../streams-world.test-kit';
import { StreamLaunchedNotificationCode } from './stream-launched.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код уведомления студенту «поток начался» (событие `launched`): название
// потока — из `getStream` по `streamId` события, от имени получателя.
// Название обязательно: отказ чтения — отказ уведомления, варианта «без
// названия» нет. Ссылка «🎓 Начать учёбу» — «Моя учёба» с записью этого
// потока. Получателей решает `listStreamLearners`; текст — снимок примеров.

const STREAM = streamId(1);
const payload = { streamId: STREAM } as const;

const code = new StreamLaunchedNotificationCode();

describe('streamLaunched — данные и ссылка', () => {
  test('название потока — из getStream по streamId события, других полей и чтений нет', async () => {
    const stub = new ReadStub().answer(GetStreamUcDef, ok(streamOf(1)));

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect<unknown>(result).toStrictEqual(ok({ streamTitle: 'Поток 1' }));
    expect(stub.calls).toEqual([
      { uc: 'getStream', input: { streamId: STREAM } },
    ]);
  });

  test('отказ чтения потока — отказ уведомления: без названия оно не уходит', async () => {
    const stub = new ReadStub().answer(
      GetStreamUcDef,
      err(StreamErrors.NOT_FOUND.make({ streamId: STREAM })),
    );

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect(result.ok).toBe(false);
  });

  test('ссылка — «Моя учёба» с записью этого потока', () => {
    expect(code.links(undefined, payload)).toEqual([
      StudyHubScreenDef.at({ streamId: STREAM }),
    ]);
  });
});
