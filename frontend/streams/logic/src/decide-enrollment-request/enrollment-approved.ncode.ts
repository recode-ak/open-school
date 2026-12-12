import {
  GetGroupInviteUcDef,
  GetStreamUcDef,
} from '@o-scl/domain/stream/contract';
import {
  type EnrollmentApprovedNotificationDef,
  StudyHubScreenDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof EnrollmentApprovedNotificationDef;

/**
 * Код `enrollmentApproved`: название потока и ссылку в группу читает от имени
 * студента (`getGroupInvite`: пусто или отказ — данные без `inviteUrl`, кнопки
 * нет). Получатель — студент из события. Ссылка на экран — «Моя учёба» с
 * записью этого потока.
 */
export class EnrollmentApprovedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { streamId } = payload;
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) return stream;
    const invite = await read(GetGroupInviteUcDef, {});
    const inviteUrl = invite.ok ? invite.value.inviteUrl : undefined;
    return ok({
      streamTitle: stream.value.title,
      ...(inviteUrl === undefined ? {} : { inviteUrl }),
    });
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    const { streamId } = payload;
    return [StudyHubScreenDef.at({ streamId })];
  }
}
