import { expect, test } from 'bun:test';
import { GetMyAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  MENTOR,
  STREAM_1,
  STREAM_TITLE,
  SUBJECT,
  streamOf,
} from '../peer-review-campaigns.test-kit';
import {
  askedId,
  CLOSES_AT,
  PLACE,
  RoundsWorld,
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

test.each([
  ['не писал', {}, false],
  ['написал, но не отправил', { [MENTOR]: 'Терпеливо разбирала ошибки' }, true],
])('%s', async (_, said, written) => {
  const world = new RoundsWorld();
  const id = world.add({ said, closed: 'expired' });
  const reads = new ReadStub()
    .answer(GetMyAnswerUcDef, ok(world.mine(id)))
    .answer(GetStreamUcDef, ok(streamOf(STREAM_1, STREAM_TITLE)));

  expect(await load(reads)).toEqual(
    ok({ streamTitle: STREAM_TITLE, closedOn: '2 января, 14:00', written }),
  );
});

test('polis молчит — не говорим, что отзыв не написан', async () => {
  const reads = new ReadStub()
    .answer(GetMyAnswerUcDef, silence())
    .answer(GetStreamUcDef, silence());

  expect(await load(reads)).toEqual(ok({ closedOn: '2 января, 14:00' }));
});
