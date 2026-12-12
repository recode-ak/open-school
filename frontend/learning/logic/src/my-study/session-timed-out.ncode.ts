import type { SessionTimedOutNotificationDef } from '@o-scl/ui';
import { StudyHubScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof SessionTimedOutNotificationDef;

/**
 * Код `sessionTimedOut`: итог, таймер и окно возврата — из payload события,
 * чтений нет; ссылка — хаб учёбы потока из payload. Окно возврата приходит
 * готовым (`returnWindowMinutes`): правило срока знает домен.
 */
export class SessionTimedOutNotificationCode extends NotificationCode<Note> {
  override async load({ payload }: NotificationLoadContext<Note>) {
    return ok({
      durationMinutes: payload.durationMinutes,
      steps: payload.steps,
      idleMinutes: payload.idleMinutes,
      returnMinutes: payload.returnWindowMinutes,
    });
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [StudyHubScreenDef.at({ streamId: payload.streamId })];
  }
}
