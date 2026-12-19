import { describe, expect, test } from 'bun:test';
import { GetStreamUcDef, StreamErrors } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { CoreErrors, err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  campaignId,
  MENTOR,
  refuse,
  STREAM_1,
  STREAM_TITLE,
  SUBJECT,
  streamOf,
  userOf,
} from '../peer-review-campaigns.test-kit';
import { ReviewWindowClosedNotificationCode } from './review-window-closed.ncode';

// Код сообщения о закрытии окна отзывов (`reviewWindowClosed`, SC-6 шаг 3,
// В4-A): день закрытия — в зоне получателя, без года; что не написано — по
// роли из payload: ментору — имя подопечного из `getUsersByIds`, студенту —
// счёт из payload. Название потока — из `getStream`, отказ — без него. Тексты
// — снимки примеров (`open-school-bot.preview.test.ts`, `reviewWindowClosed`).

/** Место получателя: Уральск, UTC+5. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

/** 21 дек. 20:00 UTC — в Уральске уже 22 дек. 01:00. */
const LATE = Date.UTC(2026, 11, 21, 20);

const payloadOf = (
  role: 'mentor' | 'subject',
  more: { written?: number; total?: number; closedAt?: number } = {},
) => ({
  campaignId: campaignId(1),
  userId: role === 'mentor' ? MENTOR : SUBJECT,
  role,
  streamId: STREAM_1,
  subjectId: SUBJECT,
  closedAt: Date.UTC(2026, 11, 21, 10),
  written: 0,
  total: 1,
  ...more,
});

const stubOk = () =>
  new ReadStub()
    .answer(GetStreamUcDef, ok(streamOf(STREAM_1, STREAM_TITLE)))
    .answer(GetUsersByIdsUcDef, ok([userOf(SUBJECT, 'Иван Петров')]));

const code = new ReviewWindowClosedNotificationCode();

describe('reviewWindowClosed — данные', () => {
  test('студент: день закрытия, название потока, счёт из payload; профили не читаются', async () => {
    const stub = stubOk();

    const result = await code.load(
      stub.notificationContext({
        place: PLACE,
        payload: payloadOf('subject', { written: 1, total: 3 }),
      }),
    );

    expect(result).toStrictEqual(
      ok({
        closedOn: '21 дек.',
        streamTitle: STREAM_TITLE,
        missing: { role: 'subject', written: 1, total: 3 },
      }),
    );
    expect(stub.calls.map((call) => call.uc)).toEqual(['getStream']);
  });

  test('ментор: имя подопечного из getUsersByIds', async () => {
    const stub = stubOk();

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload: payloadOf('mentor') }),
    );

    expect(result).toStrictEqual(
      ok({
        closedOn: '21 дек.',
        streamTitle: STREAM_TITLE,
        missing: { role: 'mentor', name: 'Иван Петров' },
      }),
    );
    expect(stub.calls).toContainEqual({
      uc: 'getUsersByIds',
      input: { userIds: [SUBJECT] },
    });
  });

  test('день закрытия — в зоне получателя: 21 дек. 20:00 UTC в UTC+5 — 22 дек.', async () => {
    const result = await code.load(
      stubOk().notificationContext({
        place: PLACE,
        payload: payloadOf('subject', { closedAt: LATE }),
      }),
    );

    expect(result).toMatchObject(ok({ closedOn: '22 дек.' }));
  });

  test('поток и профиль не прочитались — без названия, имя «Студент»', async () => {
    const stub = new ReadStub()
      .answer(
        GetStreamUcDef,
        err(StreamErrors.NOT_FOUND.make({ streamId: STREAM_1 })),
      )
      .answer(
        GetUsersByIdsUcDef,
        // Ошибок у чтения профилей в описании нет: сбой транспорта — та же форма отказа.
        refuse(CoreErrors.SERVER_INTERNAL.make()) as never,
      );

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload: payloadOf('mentor') }),
    );

    expect(result).toStrictEqual(
      ok({ closedOn: '21 дек.', missing: { role: 'mentor', name: 'Студент' } }),
    );
  });
});
