import { describe, expect, test } from 'bun:test';
import type { StudentOutcome } from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { ReviewCampaignScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  campaignId,
  MENTOR,
  STREAM_1,
  STREAM_TITLE,
  SUBJECT,
  streamOf,
} from '../peer-review-campaigns.test-kit';
import { SubjectInvitedNotificationCode } from './subject-invited.ncode';

// Код уведомления субъекту окна судьбы: название потока читается от имени
// получателя (`getStream` по `scopeId`), контекст и исход берутся из payload.
// Получателя (`subjectId`) выбирает описание, доставку — оболочка: их
// проверяют сквозные сценарии. Ссылка — кампания из payload.

const CAMPAIGN = campaignId(1);

const payloadOf = (subjectOutcome: StudentOutcome = 'completed_passed') =>
  ({
    campaignId: CAMPAIGN,
    context: 'stream_fate',
    scopeId: STREAM_1,
    subjectId: SUBJECT,
    mentorId: MENTOR,
    subjectOutcome,
  }) as const;

const code = new SubjectInvitedNotificationCode();

const stubOf = () =>
  new ReadStub().answer(GetStreamUcDef, ok(streamOf(STREAM_1, STREAM_TITLE)));

describe('subjectInvited — данные', () => {
  test('контекст и исход — из payload, название потока — из getStream', async () => {
    const stub = stubOf();

    const result = await code.load({
      payload: payloadOf('dropped'),
      read: stub.read,
      plugs: stub.plugs,
    });

    expect(result).toEqual(
      ok({ context: 'stream_fate', title: STREAM_TITLE, outcome: 'dropped' }),
    );
  });

  test('вызовы — ровно getStream по scopeId из payload', async () => {
    const stub = stubOf();

    await code.load({
      payload: payloadOf(),
      read: stub.read,
      plugs: stub.plugs,
    });

    expect(stub.calls).toEqual([
      { uc: 'getStream', input: { streamId: STREAM_1 } },
    ]);
  });
});

describe('subjectInvited — ссылка', () => {
  test('экран кампании с кампанией из payload', () => {
    const data = {
      context: 'stream_fate',
      title: STREAM_TITLE,
      outcome: 'completed_passed',
    } as const;

    expect(code.links(data, payloadOf())).toEqual([
      ReviewCampaignScreenDef.at({ campaignId: CAMPAIGN }),
    ]);
  });
});
