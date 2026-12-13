import { describe, expect, test } from 'bun:test';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { EnrollmentRequestScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { StreamStudentCard } from '../shared/stream-student-card';
import {
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  candidateProfile,
  streamId,
  streamOf,
} from '../streams-world.test-kit';
import { EnrollmentRequestedNotificationCode } from './enrollment-requested.ncode';

// Код уведомления ментору «Заявка в поток».
// Данные — из общей части (`StreamStudentCard`) по payload события `requested`;
// её ветки («профиля нет», «отказ чтения») — `shared/stream-student-card.test.ts`.
// Получателей решает запрос менторов потока (`listStreamMentors`).

const STREAM = streamId(1);

const payload = {
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
} as const;

const code = new EnrollmentRequestedNotificationCode();

const stubOf = () =>
  new ReadStub()
    .answer(GetStreamUcDef, ok(streamOf(1)))
    .answer(GetUsersByIdsUcDef, ok([candidateProfile()]));

describe('enrollmentRequested — данные и ссылка', () => {
  test('load делегирует в StreamStudentCard данные по payload события requested', async () => {
    const mine = stubOf();
    const helper = stubOf();

    expect(
      await code.load({ payload, read: mine.read, plugs: mine.plugs }),
    ).toEqual(await StreamStudentCard.data(helper.read, payload));
    expect(mine.calls).toContainEqual({
      uc: 'getStream',
      input: { streamId: STREAM },
    });
  });

  test('одна ссылка — экран заявки: поток и запись-заявка из payload', () => {
    expect(code.links(undefined, payload)).toEqual([
      EnrollmentRequestScreenDef.at({
        streamId: STREAM,
        studentId: CANDIDATE_RECORD,
      }),
    ]);
  });
});
