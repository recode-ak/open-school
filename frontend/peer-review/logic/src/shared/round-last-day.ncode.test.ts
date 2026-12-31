import { expect, test } from 'bun:test';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { ReviewRoundScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  STREAM_1,
  STREAM_TITLE,
  SUBJECT,
  streamOf,
} from '../peer-review-people.test-kit';
import {
  askedId,
  CLOSES_AT,
  PLACE,
  silence,
} from '../peer-review-rounds.test-kit';
import { RoundLastDayNotificationCode } from './round-last-day.ncode';

const PAYLOAD = {
  ...{ roundId: askedId(5), askedId: askedId(1), personId: SUBJECT },
  ...{ expiresAt: CLOSES_AT, streamId: STREAM_1, subjectId: SUBJECT },
};
const code = new RoundLastDayNotificationCode();
const load = (reads: ReadStub) =>
  code.load(reads.notificationContext({ place: PLACE, payload: PAYLOAD }));

test('поток и срок в зоне человека; потоки молчат — без названия', async () => {
  const found = ok(streamOf(STREAM_1, STREAM_TITLE));
  const until = '2 января, 14:00';

  expect(await load(new ReadStub().answer(GetStreamUcDef, found))).toEqual(
    ok({ streamTitle: STREAM_TITLE, until }),
  );
  expect(await load(new ReadStub().answer(GetStreamUcDef, silence()))).toEqual(
    ok({ until }),
  );
});

test('кнопка ведёт в окно', () => {
  expect(code.links({}, PAYLOAD)).toEqual([
    ReviewRoundScreenDef.at({ campaignId: askedId(1) }),
  ]);
});
