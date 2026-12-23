import { GetCourseUcDef } from '@o-scl/domain/course/contract';
import { People } from '@o-scl/fe-app';
import type { WishConfirmedNotificationDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { NotificationCode, type NotificationLoadContext } from 'dmg-ui';

type Note = typeof WishConfirmedNotificationDef;

/** Код `wishConfirmed`: профиль автора необязателен — без него уведомление без имени. */
export class WishConfirmedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { userId, courseId } = payload;
    const people = await People.read(read, [userId]);
    if (!people.ok) return people;
    const course = await read(GetCourseUcDef, { courseId });
    if (!course.ok) return course;
    const name = people.value.nameOf(userId);
    return ok({
      ...(name === undefined ? {} : { name }),
      course: course.value.title,
    });
  }
}
