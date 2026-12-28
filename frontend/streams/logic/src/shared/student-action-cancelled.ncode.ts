import type { StudentActionCancelledNotificationDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { NotificationCode, type NotificationLoadContext } from 'dmg-ui';

type Def = typeof StudentActionCancelledNotificationDef;

/** Код `studentActionCancelled`: всё — из события, как у действия с потоком. */
export class StudentActionCancelledNotificationCode extends NotificationCode<Def> {
  override async load({ payload }: NotificationLoadContext<Def>) {
    const { action, streamTitle, reason } = payload;
    return ok({ action, streamTitle, reason });
  }
}
