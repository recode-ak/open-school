import { expect, test } from 'bun:test';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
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
import { RoundMissedNotificationCode } from './round-missed.ncode';

const PAYLOAD = {
  ...{ roundId: askedId(5), askedId: askedId(1), personId: SUBJECT },
  ...{ closedAt: CLOSES_AT, streamId: STREAM_1, subjectId: SUBJECT },
};
const load = (reads: ReadStub) =>
  new RoundMissedNotificationCode().load(
    reads.notificationContext({ place: PLACE, payload: PAYLOAD }),
  );

test('по какому потоку вышло время; потоки молчат — без названия', async () => {
  const found = ok(streamOf(STREAM_1, STREAM_TITLE));

  expect(await load(new ReadStub().answer(GetStreamUcDef, found))).toEqual(
    ok({ streamTitle: STREAM_TITLE }),
  );
  expect(await load(new ReadStub().answer(GetStreamUcDef, silence()))).toEqual(
    ok({}),
  );
});
