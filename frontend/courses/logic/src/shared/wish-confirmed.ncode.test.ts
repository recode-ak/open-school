import { describe, expect, test } from 'bun:test';
import { GetCourseUcDef } from '@o-scl/domain/course/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { userOf } from '../courses-invites.test-kit';
import { COURSE_ID, COURSE_TITLE, USER } from '../courses-wishes.test-kit';
import { WishConfirmedNotificationCode } from './wish-confirmed.ncode';

// Код уведомления менторам «желание подтверждено»: имя автора и название
// курса читаются от имени ментора. Получателей (без автора) выбирает UC
// `listCourseMentors` — их проверяют сквозные сценарии оболочки.

const PAYLOAD = { userId: USER, courseId: COURSE_ID };

const code = new WishConfirmedNotificationCode();

const stubOf = () =>
  new ReadStub()
    .answer(GetUsersByIdsUcDef, ok([userOf({ uuid: USER, name: 'Марина' })]))
    .answer(
      GetCourseUcDef,
      ok({ uuid: COURSE_ID, title: COURSE_TITLE } as never),
    );

describe('wishConfirmed — данные', () => {
  test('имя автора желания и название курса; читаются автор по userId и курс по courseId', async () => {
    const stub = stubOf();

    const result = await code.load({
      payload: PAYLOAD,
      read: stub.read,
      plugs: stub.plugs,
    });

    expect(result).toEqual(ok({ name: 'Марина', course: COURSE_TITLE }));
    expect(stub.calls).toEqual([
      { uc: 'getUsersByIds', input: { userIds: [USER] } },
      { uc: 'getCourse', input: { courseId: COURSE_ID } },
    ]);
  });

  test('профиля автора нет (пустой ответ) — данные без имени, уведомление уходит', async () => {
    const stub = stubOf().answer(GetUsersByIdsUcDef, ok([]));

    const result = await code.load({
      payload: PAYLOAD,
      read: stub.read,
      plugs: stub.plugs,
    });

    expect(result).toEqual(ok({ course: COURSE_TITLE }));
  });
});
