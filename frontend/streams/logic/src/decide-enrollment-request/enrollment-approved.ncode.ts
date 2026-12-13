import type { EnrollmentApprovedNotificationDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';
import { StreamEntryNotice } from '../shared/stream-entry-notice';

type Note = typeof EnrollmentApprovedNotificationDef;

/**
 * Код `enrollmentApproved`: название потока, ссылка в группу и ссылка на «Моя
 * учёба» — общая часть уведомлений о входе (`StreamEntryNotice`) от имени
 * студента; отказ чтения — данные без поля, уведомление уходит. Получатель —
 * студент из события.
 */
export class EnrollmentApprovedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    return ok(await StreamEntryNotice.data(read, payload));
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return StreamEntryNotice.links(payload);
  }
}
