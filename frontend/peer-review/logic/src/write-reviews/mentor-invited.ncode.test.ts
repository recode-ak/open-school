import { describe, expect, test } from 'bun:test';
import type { StudentOutcome } from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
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
  userOf,
} from '../peer-review-campaigns.test-kit';
import { MentorInvitedNotificationCode } from './mentor-invited.ncode';

// Код уведомления ментору потока: название потока и имя подопечного читаются
// от имени получателя, контекст и исход — из payload. Нет профиля подопечного
// — данные без имени (представление подставит запасное слово). Ссылка —
// кампания из payload.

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

const code = new MentorInvitedNotificationCode();

const stubOf = () =>
  new ReadStub()
    .answer(GetStreamUcDef, ok(streamOf(STREAM_1, STREAM_TITLE)))
    .answer(GetUsersByIdsUcDef, ok([userOf(SUBJECT, 'Иван Студентов')]));

/** Вызовы по имени UC: порядок чтений коду не навязываем. */
const sortedCalls = (stub: ReadStub) =>
  [...stub.calls].sort((a, b) => a.uc.localeCompare(b.uc));

describe('mentorInvited — данные', () => {
  test('контекст и исход — из payload, название и имя — из чтений', async () => {
    const stub = stubOf();

    const result = await code.load({
      payload: payloadOf('dropped'),
      read: stub.read,
      plugs: stub.plugs,
    });

    expect(result).toEqual(
      ok({
        context: 'stream_fate',
        title: STREAM_TITLE,
        outcome: 'dropped',
        name: 'Иван Студентов',
      }),
    );
  });

  test('вызовы — ровно getStream по scopeId и getUsersByIds по subjectId', async () => {
    const stub = stubOf();

    await code.load({
      payload: payloadOf(),
      read: stub.read,
      plugs: stub.plugs,
    });

    expect(sortedCalls(stub)).toEqual([
      { uc: 'getStream', input: { streamId: STREAM_1 } },
      { uc: 'getUsersByIds', input: { userIds: [SUBJECT] } },
    ]);
  });

  test('профиля подопечного нет (пустой ответ) — данные без имени, уведомление уходит', async () => {
    const stub = stubOf().answer(GetUsersByIdsUcDef, ok([]));

    const result = await code.load({
      payload: payloadOf(),
      read: stub.read,
      plugs: stub.plugs,
    });

    expect(result).toStrictEqual(
      ok({
        context: 'stream_fate',
        title: STREAM_TITLE,
        outcome: 'completed_passed',
      }),
    );
  });
});

describe('mentorInvited — ссылка', () => {
  test('экран кампании с кампанией из payload', () => {
    const data = {
      context: 'stream_fate',
      title: STREAM_TITLE,
      outcome: 'dropped',
      name: 'Иван Студентов',
    } as const;

    expect(code.links(data, payloadOf('dropped'))).toEqual([
      ReviewCampaignScreenDef.at({ campaignId: CAMPAIGN }),
    ]);
  });
});
