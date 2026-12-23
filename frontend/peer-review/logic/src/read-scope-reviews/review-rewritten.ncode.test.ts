import { describe, expect, test } from 'bun:test';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { usersFound } from '@o-scl/fe-app/testing';
import { ScopeReviewsScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  campaignId,
  PEER_A,
  STREAM_1,
  SUBJECT,
  userOf,
} from '../peer-review-campaigns.test-kit';
import { ReviewRewrittenNotificationCode } from './review-rewritten.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код уведомления адресату о замене текста отзыва: те же данные и ссылка,
// что у «нового отзыва» (`reviewReceived`) — имя автора, кем приходится,
// карточка отзыва в отзывах потока. Случаи без имени и чужого профиля —
// в `review-received.ncode.test.ts`: разбор общий.

const REVIEW = '00000000-0000-4000-8000-0000000e0001';

const PAYLOAD = {
  reviewId: REVIEW,
  campaignId: campaignId(1),
  scopeId: STREAM_1,
  authorId: PEER_A,
  recipientId: SUBJECT,
  direction: 'student_mentor',
} as const;

const code = new ReviewRewrittenNotificationCode();

describe('reviewRewritten', () => {
  test('данные — имя автора из getUsersByIds и кем приходится по направлению', async () => {
    const stub = new ReadStub().answer(
      GetUsersByIdsUcDef,
      usersFound(userOf(PEER_A, 'Пётр Одногруппников')),
    );

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload: PAYLOAD }),
    );

    expect(result).toEqual(
      ok({ name: 'Пётр Одногруппников', relation: 'student' }),
    );
  });

  test('ссылка — карточка этого отзыва в отзывах потока', () => {
    expect(code.links({ relation: 'student' }, PAYLOAD)).toEqual([
      ScopeReviewsScreenDef.at({
        streamId: STREAM_1,
        page: 0,
        reviewId: REVIEW,
      }),
    ]);
  });
});
