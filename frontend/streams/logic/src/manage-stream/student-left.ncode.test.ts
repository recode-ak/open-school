import { describe, expect, test } from 'bun:test';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { usersFound } from '@o-scl/fe-app/testing';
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
import { StudentLeftNotificationCode } from './student-left.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код уведомления ментору «Студент покинул учёбу»: данные и ссылка — из общей
// части ухода (`StreamStudentCard`) по payload своего события `abandoned`.
// Общие ветки ухода («профиля нет», «отказ чтения») проверяются в
// `shared/stream-student-card.test.ts` — это тот же помощник. Получателя решает
// домен (`listAbandonmentRecipients`).

const STREAM = streamId(1);

const payload = {
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  who: 'self',
  cause: 'voluntary',
} as const;

const code = new StudentLeftNotificationCode();

const stubOf = () =>
  new ReadStub()
    .answer(GetStreamUcDef, ok(streamOf(1)))
    .answer(GetUsersByIdsUcDef, usersFound(candidateProfile()));

describe('studentLeft — общая часть ухода', () => {
  test('load делегирует в StreamStudentCard данные по payload события abandoned', async () => {
    const mine = stubOf();
    const helper = stubOf();

    expect(
      await code.load(mine.notificationContext({ place: PLACE, payload })),
    ).toEqual(await StreamStudentCard.data(helper.read, payload));
    expect(mine.calls).toContainEqual({
      uc: 'getStream',
      input: { streamId: payload.streamId },
    });
  });

  test('links делегирует в StreamStudentCard ссылку по payload события abandoned', () => {
    expect(code.links(undefined, payload)).toEqual(
      StreamStudentCard.links(payload),
    );
  });
});
