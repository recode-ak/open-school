import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import {
  type ReturnDeclinedNotificationDef,
  StreamCardScreenDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof ReturnDeclinedNotificationDef;

/**
 * Код `returnDeclined`: название потока читается от имени человека (отказ —
 * без названия: ответ ментора важнее), причина — из события как есть
 * (экранирует и режет представление и транспорт). Ссылка — карточка этого
 * потока: попроситься снова можно там.
 */
export class ReturnDeclinedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { streamId, reason } = payload;
    const stream = await read(GetStreamUcDef, { streamId });
    return ok(
      stream.ok ? { streamTitle: stream.value.title, reason } : { reason },
    );
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [StreamCardScreenDef.at({ streamId: payload.streamId })];
  }
}
