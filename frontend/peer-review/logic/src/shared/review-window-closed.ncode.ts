import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { LocalZone } from '@o-scl/kernel';
import type { ReviewWindowClosedNotificationDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  NotificationCode,
  type NotificationDataOf,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof ReviewWindowClosedNotificationDef;
type Missing = NotificationDataOf<Note>['missing'];

/** Имя подопечного, когда профиль не прочитался. */
const NO_NAME = 'Студент';

/**
 * Код `reviewWindowClosed`: день закрытия окна — в зоне получателя (D-90),
 * «21 дек.»; название потока — из `getStream` от имени человека (отказ — без
 * названия); что не написано — по роли из payload: ментору — имя подопечного
 * (`getUsersByIds`, отказ — «Студент»), студенту — счёт из payload. Ссылок нет.
 */
export class ReviewWindowClosedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read, place }: NotificationLoadContext<Note>) {
    const closedOn = LocalZone.of(place.timeZone).formatShortDate(
      payload.closedAt,
    );
    const stream = await read(GetStreamUcDef, { streamId: payload.streamId });
    const missing = await ReviewWindowClosedNotificationCode.missing(
      payload,
      read,
    );
    return ok({
      closedOn,
      ...(stream.ok ? { streamTitle: stream.value.title } : {}),
      missing,
    });
  }

  /** Что не написано: ментору — о ком, студенту — сколько из скольких. */
  private static async missing(
    payload: NotificationPayloadOf<Note>,
    read: NotificationLoadContext<Note>['read'],
  ): Promise<Missing> {
    const { role, subjectId, written, total } = payload;
    if (role === 'subject') return { role, written, total };
    const users = await read(GetUsersByIdsUcDef, { userIds: [subjectId] });
    const name =
      (users.ok ? users.value.find((one) => one.uuid === subjectId) : undefined)
        ?.name ?? NO_NAME;
    return { role, name };
  }
}
