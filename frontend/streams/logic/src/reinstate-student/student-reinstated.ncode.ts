import {
  GetGroupInviteUcDef,
  GetStreamUcDef,
  GetStudentProgressUcDef,
} from '@o-scl/domain/stream/contract';
import {
  type StudentReinstatedNotificationDef,
  StudyHubScreenDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof StudentReinstatedNotificationDef;

/**
 * Код `studentReinstated`: название потока и прогресс читаются от имени
 * студента. Прогресс — `module` домена как есть (DOM-18); отказ чтения или
 * ответ без расчётов — данные без `progress`: возврат важнее счётчика.
 * Ссылку в группу читает `getGroupInvite`: пусто или отказ — данные без
 * `inviteUrl` (кнопки нет). Отказ чтения потока — отказ загрузки. Ссылка на
 * экран — «Моя учёба» с записью этого потока.
 */
export class StudentReinstatedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { streamId, studentId } = payload;
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) return stream;
    const progress = await read(GetStudentProgressUcDef, { studentId });
    const module = progress.ok ? progress.value.progress?.module : undefined;
    const invite = await read(GetGroupInviteUcDef, {});
    const inviteUrl = invite.ok ? invite.value.inviteUrl : undefined;
    return ok({
      streamTitle: stream.value.title,
      ...(inviteUrl === undefined ? {} : { inviteUrl }),
      ...(module === undefined
        ? {}
        : { progress: { completed: module.completed, total: module.total } }),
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
