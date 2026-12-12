import { GetCourseUcDef, GetModuleUcDef } from '@o-scl/domain/course/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import {
  StreamInviteScreenDef,
  type WishInvitedNotificationDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof WishInvitedNotificationDef;

/** Код `wishInvited`: ссылка — экран приглашения по адресу из payload; название цели читается от имени получателя. */
export class WishInvitedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const stream = await read(GetStreamUcDef, { streamId: payload.streamId });
    if (!stream.ok) return stream;
    if (payload.targetKind === 'course') {
      const course = await read(GetCourseUcDef, { courseId: payload.courseId });
      if (!course.ok) return course;
      return ok({
        kind: 'course' as const,
        title: course.value.title,
        stream: stream.value.title,
      });
    }
    const module = await read(GetModuleUcDef, { moduleId: payload.moduleId });
    if (!module.ok) return module;
    return ok({
      kind: 'module' as const,
      title: module.value.title,
      stream: stream.value.title,
    });
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [
      StreamInviteScreenDef.at({
        streamId: payload.streamId,
        kind: payload.targetKind,
        targetId:
          payload.targetKind === 'course' ? payload.courseId : payload.moduleId,
      }),
    ];
  }
}
