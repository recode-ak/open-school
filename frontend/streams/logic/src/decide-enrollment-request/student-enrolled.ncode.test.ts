import { describe, expect, test } from 'bun:test';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { usersFound } from '@o-scl/fe-app/testing';
import { StudentCardScreenDef } from '@o-scl/ui';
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
import { StudentEnrolledNotificationCode } from './student-enrolled.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код уведомления ментору «Новый студент» (запись в набор, без заявки).
// Данные — из общей части (`StreamStudentCard`) по payload события `enrolled`;
// её ветки («профиля нет», «отказ чтения») — `shared/stream-student-card.test.ts`.
// Получателей решает запрос менторов потока (`listStreamMentors`).

const STREAM = streamId(1);

const payload = {
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  moduleId: '00000000-0000-4000-8000-0000000a0101',
} as const;

const code = new StudentEnrolledNotificationCode();

const stubOf = () =>
  new ReadStub()
    .answer(GetStreamUcDef, ok(streamOf(1)))
    .answer(GetUsersByIdsUcDef, usersFound(candidateProfile()));

describe('studentEnrolled — данные и ссылка', () => {
  test('load делегирует в StreamStudentCard данные по payload события enrolled', async () => {
    const mine = stubOf();
    const helper = stubOf();

    expect(
      await code.load(mine.notificationContext({ place: PLACE, payload })),
    ).toEqual(await StreamStudentCard.data(helper.read, payload));
    expect(mine.calls).toContainEqual({
      uc: 'getStream',
      input: { streamId: STREAM },
    });
  });

  test('одна ссылка — «Студенты потока» этого потока из payload', () => {
    expect(code.links(undefined, payload)).toEqual([
      StudentCardScreenDef.at({ streamId: STREAM }),
    ]);
  });
});
