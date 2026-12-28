import type { StreamActionCancelledNotificationDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { NotificationCode, type NotificationLoadContext } from 'dmg-ui';

type Def = typeof StreamActionCancelledNotificationDef;

/**
 * Код `streamActionCancelled`: всё — из события. Поток не читается: из
 * неудавшегося создания он уже исчез.
 */
export class StreamActionCancelledNotificationCode extends NotificationCode<Def> {
  override async load({ payload }: NotificationLoadContext<Def>) {
    const { action, streamTitle, reason } = payload;
    return ok({ action, streamTitle, reason });
  }
}
