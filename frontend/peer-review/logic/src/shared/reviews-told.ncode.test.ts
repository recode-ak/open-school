import { expect, test } from 'bun:test';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { usersFound } from '@o-scl/fe-app/testing';
import { ScopeReviewsScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  MENTOR,
  PEER_A,
  STREAM_1,
  STREAM_TITLE,
  SUBJECT,
  streamOf,
  userOf,
} from '../peer-review-campaigns.test-kit';
import { askedId, PLACE, silence } from '../peer-review-rounds.test-kit';
import { ReviewsToldNotificationCode } from './reviews-told.ncode';

const PAYLOAD = {
  ...{ roundId: askedId(5), recipientId: SUBJECT, streamId: STREAM_1 },
  ...{ subjectId: SUBJECT, subjectOutcome: 'completed_passed' as const },
  authors: [
    { personId: MENTOR, relation: 'mentor' as const },
    { personId: PEER_A, relation: 'classmate' as const },
  ],
};
const code = new ReviewsToldNotificationCode();
const load = (reads: ReadStub) =>
  code.load(reads.notificationContext({ place: PLACE, payload: PAYLOAD }));

test('одно сообщение на всех авторов; кого не нашли — только роль', async () => {
  const reads = new ReadStub()
    .answer(GetStreamUcDef, ok(streamOf(STREAM_1, STREAM_TITLE)))
    .answer(GetUsersByIdsUcDef, usersFound(userOf(MENTOR, 'Анна Ли')));

  expect(await load(reads)).toEqual(
    ok({
      streamTitle: STREAM_TITLE,
      authors: [
        { name: 'Анна Ли', relation: 'mentor' },
        { relation: 'classmate' },
      ],
    }),
  );
});

test('школа молчит — сообщение всё равно уходит', async () => {
  const reads = new ReadStub()
    .answer(GetStreamUcDef, silence())
    .answer(GetUsersByIdsUcDef, silence());

  expect(await load(reads)).toEqual(
    ok({ authors: [{ relation: 'mentor' }, { relation: 'classmate' }] }),
  );
});

test('кнопка ведёт в отзывы этого потока', () => {
  expect(code.links({}, PAYLOAD)).toEqual([
    ScopeReviewsScreenDef.at({ streamId: STREAM_1, page: 0 }),
  ]);
});
