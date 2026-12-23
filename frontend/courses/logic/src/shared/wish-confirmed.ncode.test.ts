import { describe, expect, test } from 'bun:test';
import { GetCourseUcDef } from '@o-scl/domain/course/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { usersFound } from '@o-scl/fe-app/testing';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { userOf } from '../courses-invites.test-kit';
import {
  COURSE_ID,
  COURSE_TITLE,
  courseView,
  USER,
} from '../courses-wishes.test-kit';
import { WishConfirmedNotificationCode } from './wish-confirmed.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код уведомления менторам «желание подтверждено»: имя автора и название
// курса читаются от имени ментора. Получателей (без автора) выбирает UC
// `listCourseMentors` — их проверяют сквозные сценарии оболочки.

const PAYLOAD = { userId: USER, courseId: COURSE_ID };

const code = new WishConfirmedNotificationCode();

const stubOf = () =>
  new ReadStub()
    .answer(
      GetUsersByIdsUcDef,
      usersFound(userOf({ uuid: USER, name: 'Марина' })),
    )
    .answer(GetCourseUcDef, ok(courseView()));

describe('wishConfirmed — данные', () => {
  test('имя автора желания и название курса; читаются автор по userId и курс по courseId', async () => {
    const stub = stubOf();

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload: PAYLOAD }),
    );

    expect(result).toEqual(ok({ name: 'Марина', course: COURSE_TITLE }));
    expect(stub.calls).toEqual([
      { uc: 'getUsersByIds', input: { userIds: [USER] } },
      { uc: 'getCourse', input: { courseId: COURSE_ID } },
    ]);
  });

  test('профиля автора нет (пустой ответ) — данные без имени, уведомление уходит', async () => {
    const stub = stubOf().answer(GetUsersByIdsUcDef, usersFound());

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload: PAYLOAD }),
    );

    expect(result).toEqual(ok({ course: COURSE_TITLE }));
  });
});
