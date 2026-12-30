import { expect, test } from 'bun:test';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { usersFound } from '@o-scl/fe-app/testing';
import { ScopeReviewsScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  MENTOR,
  STREAM_1,
  STREAM_TITLE,
  SUBJECT,
  streamOf,
  userOf,
} from '../peer-review-campaigns.test-kit';
import { askedId, PLACE, silence } from '../peer-review-rounds.test-kit';
import { OwnReviewWordNotificationCode } from './own-review-word.ncode';

const PAYLOAD = {
  ...{ roundId: askedId(5), recipientId: MENTOR, personId: SUBJECT },
  streamId: STREAM_1,
};
const code = new OwnReviewWordNotificationCode();
const load = (reads: ReadStub) =>
  code.load(reads.notificationContext({ place: PLACE, payload: PAYLOAD }));

test('поток и кто дописал', async () => {
  const reads = new ReadStub()
    .answer(GetStreamUcDef, ok(streamOf(STREAM_1, STREAM_TITLE)))
    .answer(GetUsersByIdsUcDef, usersFound(userOf(SUBJECT, 'Лия Сон')));

  expect(await load(reads)).toEqual(
    ok({ streamTitle: STREAM_TITLE, name: 'Лия Сон' }),
  );
});

test('школа молчит — сообщение всё равно уходит', async () => {
  const reads = new ReadStub()
    .answer(GetStreamUcDef, silence())
    .answer(GetUsersByIdsUcDef, silence());

  expect(await load(reads)).toEqual(ok({}));
});

test('кнопка ведёт в отзывы этого потока', () => {
  expect(code.links({}, PAYLOAD)).toEqual([
    ScopeReviewsScreenDef.at({ streamId: STREAM_1, page: 0 }),
  ]);
});
