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
} from '../peer-review-campaigns.test-kit';
import {
  askedId,
  CLOSES_AT,
  PLACE,
  silence,
} from '../peer-review-rounds.test-kit';
import { RoundLastDayNotificationCode } from './round-last-day.ncode';

const payloadOf = (progress: 'not_written' | 'not_sent') => ({
  ...{ roundId: askedId(5), askedId: askedId(1), personId: SUBJECT },
  ...{ progress, expiresAt: CLOSES_AT },
  ...{ streamId: STREAM_1, subjectId: SUBJECT },
});
const code = new RoundLastDayNotificationCode();

test.each([
  ['not_written', false],
  ['not_sent', true],
] as const)(
  '%s — срок в зоне человека, написан: %p',
  async (progress, written) => {
    const reads = new ReadStub().answer(
      GetStreamUcDef,
      ok(streamOf(STREAM_1, STREAM_TITLE)),
    );
    const payload = payloadOf(progress);

    expect(
      await code.load(reads.notificationContext({ place: PLACE, payload })),
    ).toEqual(
      ok({ streamTitle: STREAM_TITLE, until: '2 января, 14:00', written }),
    );
  },
);

test('потоки молчат — без названия; кнопка ведёт в окно', async () => {
  const reads = new ReadStub().answer(GetStreamUcDef, silence());
  const payload = payloadOf('not_written');

  expect(
    await code.load(reads.notificationContext({ place: PLACE, payload })),
  ).toEqual(ok({ until: '2 января, 14:00', written: false }));
  expect(code.links({}, payload)).toEqual([
    ReviewRoundScreenDef.at({ campaignId: askedId(1) }),
  ]);
});
