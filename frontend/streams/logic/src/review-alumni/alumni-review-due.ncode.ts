import {
  type AlumniReviewDueNotificationDef,
  AlumniReviewScreenDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof AlumniReviewDueNotificationDef;

/**
 * Код `alumniReviewDue`: число людей уже в payload события круга пересмотра,
 * чтений нет. Получателей решает `listSchoolOrganizers` (организатор и ментор
 * в одном лице — одно сообщение); ссылка — экран «Пересмотр выпускников» без
 * параметров. Пустой круг событие не пишет — уведомление не уходит.
 */
export class AlumniReviewDueNotificationCode extends NotificationCode<Note> {
  override async load({ payload }: NotificationLoadContext<Note>) {
    const { count } = payload;
    return ok({ count });
  }

  override links(
    _data: unknown,
    _payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [AlumniReviewScreenDef.at({})];
  }
}
