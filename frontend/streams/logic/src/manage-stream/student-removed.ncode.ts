import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import {
  StreamCardScreenDef,
  type StudentRemovedNotificationDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof StudentRemovedNotificationDef;

/**
 * Код `studentRemoved`: название потока читается от имени студента,
 * `byMentor` — из причины в payload. Получателя и пропуск по причине решает
 * `listAbandonmentRecipients`; ссылка — карточка потока из payload.
 */
export class StudentRemovedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const stream = await read(GetStreamUcDef, { streamId: payload.streamId });
    if (!stream.ok) return stream;
    return ok({
      streamTitle: stream.value.title,
      byMentor: payload.cause === 'by_mentor',
    });
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [StreamCardScreenDef.at({ streamId: payload.streamId })];
  }
}
