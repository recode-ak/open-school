import { describe, expect, test } from 'bun:test';
import {
  GetWindowMissUcDef,
  PEER_REVIEW_TASK_KINDS,
  ReviewCampaignErrors,
} from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef, StreamErrors } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { usersFound } from '@o-scl/fe-app/testing';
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
// В4-A) на `task.task-mark.expired` задачи окна: что у получателя не написано —
// `getWindowMiss` по `refs.campaignId` от его имени; день закрытия — в зоне
// получателя, без года; ментору — имя подопечного из `getUsersByIds`,
// студенту — счёт. Название потока — из `getStream`, отказ — без него.
// Тексты — снимки примеров (`open-school-bot.preview.test.ts`,
// `reviewWindowClosed`).

/** Место получателя: Уральск, UTC+5. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

/** 21 дек. 20:00 UTC — в Уральске уже 22 дек. 01:00. */
const LATE = Date.UTC(2026, 11, 21, 20);

/** Задача окна, закрытая «истекло»: исполнитель — получатель. */
const payloadOf = (role: 'mentor' | 'subject') => ({
  kind:
    role === 'mentor'
      ? PEER_REVIEW_TASK_KINDS.mentorReview
      : PEER_REVIEW_TASK_KINDS.subjectReviews,
  key: campaignId(1),
  refs: { campaignId: campaignId(1), streamId: STREAM_1, subjectId: SUBJECT },
  executorId: role === 'mentor' ? MENTOR : SUBJECT,
});

const missOf = (
  role: 'mentor' | 'subject',
  more: { written?: number; total?: number; closedAt?: number } = {},
) => ({
  role,
  streamId: STREAM_1,
  subjectId: SUBJECT,
  closedAt: Date.UTC(2026, 11, 21, 10),
  written: 0,
  total: 1,
  ...more,
});

const stubOk = (miss = missOf('subject')) =>
  new ReadStub()
    .answer(GetWindowMissUcDef, ok(miss))
    .answer(GetStreamUcDef, ok(streamOf(STREAM_1, STREAM_TITLE)))
    .answer(GetUsersByIdsUcDef, usersFound(userOf(SUBJECT, 'Иван Петров')));

const code = new ReviewWindowClosedNotificationCode();

describe('reviewWindowClosed — данные', () => {
  test('студент: окно по refs, день закрытия, название потока, счёт; профили не читаются', async () => {
    const stub = stubOk(missOf('subject', { written: 1, total: 3 }));

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload: payloadOf('subject') }),
    );

    expect(result).toStrictEqual(
      ok({
        closedOn: '21 дек.',
        streamTitle: STREAM_TITLE,
        missing: { role: 'subject', written: 1, total: 3 },
      }),
    );
    expect(stub.calls).toEqual([
      { uc: 'getWindowMiss', input: { campaignId: campaignId(1) } },
      { uc: 'getStream', input: { streamId: STREAM_1 } },
    ]);
  });

  test('ментор: имя подопечного из getUsersByIds', async () => {
    const stub = stubOk(missOf('mentor'));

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
      stubOk(missOf('subject', { closedAt: LATE })).notificationContext({
        place: PLACE,
        payload: payloadOf('subject'),
      }),
    );

    expect(result).toMatchObject(ok({ closedOn: '22 дек.' }));
  });

  test('поток и профиль не прочитались — без названия, имя «Студент»', async () => {
    const stub = new ReadStub()
      .answer(GetWindowMissUcDef, ok(missOf('mentor')))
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

  test('окно не прочиталось — отказ чтения: сообщения нет', async () => {
    const refused = err(
      ReviewCampaignErrors.NOT_FOUND.make({ campaignId: campaignId(1) }),
    );
    const stub = new ReadStub().answer(GetWindowMissUcDef, refused);

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload: payloadOf('mentor') }),
    );

    expect(result.ok).toBe(false);
  });
});
