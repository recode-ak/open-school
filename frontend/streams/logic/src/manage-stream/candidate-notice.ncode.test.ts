import { describe, expect, test } from 'bun:test';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { RemoveCandidateScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  CANDIDATE_NAME,
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  candidateProfile,
  streamId,
  streamOf,
} from '../streams-world.test-kit';
import { CandidateNoticeNotificationCode } from './candidate-notice.ncode';

// Код уведомления ментору «Кандидат на снятие»: название потока и имя
// студента читаются от имени ментора, дни и `wasWarned` — из payload. Нет
// профиля студента — данные без имени (представление пишет «Студент»).
// Получателя (ментора потока) выбирает `listStreamMentors`. Ссылка — экран
// кандидата с потоком и записью из payload.

const STREAM = streamId(1);

const payloadOf = (extra: { days?: number; wasWarned?: boolean } = {}) => ({
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  days: 7,
  wasWarned: false,
  ...extra,
});

const code = new CandidateNoticeNotificationCode();

const stubOf = () =>
  new ReadStub()
    .answer(GetStreamUcDef, ok(streamOf(1)))
    .answer(GetUsersByIdsUcDef, ok([candidateProfile()]));

/** Вызовы по имени UC: порядок чтений коду не навязываем. */
const sortedCalls = (stub: ReadStub) =>
  [...stub.calls].sort((a, b) => a.uc.localeCompare(b.uc));

describe('candidateNotice — данные', () => {
  test('имя и название — из чтений, дни и wasWarned — из payload; вызовы — getStream по streamId и getUsersByIds по userId студента', async () => {
    const stub = stubOf();

    const result = await code.load({
      payload: payloadOf({ days: 9, wasWarned: true }),
      read: stub.read,
      plugs: stub.plugs,
    });

    expect(result).toEqual(
      ok({
        studentName: CANDIDATE_NAME,
        streamTitle: 'Поток 1',
        days: 9,
        wasWarned: true,
      }),
    );
    expect(sortedCalls(stub)).toEqual([
      { uc: 'getStream', input: { streamId: STREAM } },
      { uc: 'getUsersByIds', input: { userIds: [CANDIDATE_USER] } },
    ]);
  });

  test('профиля студента нет (пустой ответ) — данные без имени, уведомление уходит', async () => {
    const stub = stubOf().answer(GetUsersByIdsUcDef, ok([]));

    const result = await code.load({
      payload: payloadOf(),
      read: stub.read,
      plugs: stub.plugs,
    });

    expect(result).toStrictEqual(
      ok({ streamTitle: 'Поток 1', days: 7, wasWarned: false }),
    );
  });
});

describe('candidateNotice — ссылка', () => {
  test('экран кандидата с потоком и записью студента из payload', () => {
    const data = {
      studentName: CANDIDATE_NAME,
      streamTitle: 'Поток 1',
      days: 7,
      wasWarned: false,
    };

    expect(code.links(data, payloadOf())).toEqual([
      RemoveCandidateScreenDef.at({
        streamId: STREAM,
        studentId: CANDIDATE_RECORD,
      }),
    ]);
  });
});
