import { describe, expect, test } from 'bun:test';
import type { ReviewDirection } from '@o-scl/domain/peer-review/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { usersFound } from '@o-scl/fe-app/testing';
import { ScopeReviewsScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  campaignId,
  MENTOR,
  PEER_A,
  STREAM_1,
  SUBJECT,
  userOf,
} from '../peer-review-campaigns.test-kit';
import { ReviewReceivedNotificationCode } from './review-received.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код уведомления адресату о новом отзыве: имя автора читается от имени
// адресата одним запросом, роль автора («кем приходится») — из направления
// в payload, поток для ссылки — из `scopeId`. Нет профиля автора — данные
// без имени. Получателя (`recipientId`) выбирает описание.

const REVIEW = '00000000-0000-4000-8000-0000000e0001';

const payloadOf = (direction: ReviewDirection = 'student_student') =>
  ({
    reviewId: REVIEW,
    campaignId: campaignId(1),
    scopeId: STREAM_1,
    authorId: PEER_A,
    recipientId: SUBJECT,
    direction,
  }) as const;

const code = new ReviewReceivedNotificationCode();

const stubOf = () =>
  new ReadStub().answer(
    GetUsersByIdsUcDef,
    usersFound(userOf(PEER_A, 'Пётр Одногруппников')),
  );

describe('reviewReceived — данные', () => {
  test.each([
    ['student_student', 'classmate'],
    ['student_mentor', 'student'],
    ['mentor_student', 'mentor'],
  ] as const)(
    'направление %s — relation %s, имя автора из getUsersByIds',
    async (direction, relation) => {
      const stub = stubOf();

      const result = await code.load(
        stub.notificationContext({
          place: PLACE,
          payload: payloadOf(direction),
        }),
      );

      expect(result).toEqual(ok({ name: 'Пётр Одногруппников', relation }));
    },
  );

  test('вызов один — getUsersByIds по authorId', async () => {
    const stub = stubOf();

    await code.load(
      stub.notificationContext({ place: PLACE, payload: payloadOf() }),
    );

    expect(stub.calls).toEqual([
      { uc: 'getUsersByIds', input: { userIds: [PEER_A] } },
    ]);
  });

  test('профиля автора нет (пустой ответ) — данные без имени, уведомление уходит', async () => {
    const stub = stubOf().answer(GetUsersByIdsUcDef, usersFound());

    const result = await code.load(
      stub.notificationContext({
        place: PLACE,
        payload: payloadOf('mentor_student'),
      }),
    );

    expect(result).toStrictEqual(ok({ relation: 'mentor' }));
  });

  test('в ответе чужой профиль — имени автора нет', async () => {
    const stub = stubOf().answer(
      GetUsersByIdsUcDef,
      usersFound(userOf(MENTOR, 'Алексей Ментор')),
    );

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload: payloadOf() }),
    );

    expect(result).toStrictEqual(ok({ relation: 'classmate' }));
  });
});

describe('reviewReceived — ссылка', () => {
  test('карточка этого отзыва в отзывах потока из scopeId', () => {
    const data = {
      name: 'Пётр Одногруппников',
      relation: 'classmate',
    } as const;

    expect(code.links(data, payloadOf())).toEqual([
      ScopeReviewsScreenDef.at({
        streamId: STREAM_1,
        page: 0,
        reviewId: REVIEW,
      }),
    ]);
  });
});
