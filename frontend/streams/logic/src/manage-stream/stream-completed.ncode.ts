import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import type { StreamCompletedNotificationDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { NotificationCode, type NotificationLoadContext } from 'dmg-ui';

type Note = typeof StreamCompletedNotificationDef;

/**
 * Код `streamCompleted`: название потока и день удаления темы — из
 * `getStream`, читается от имени получателя. Дня нет — у потока нет живой
 * темы. Исход и «Что дальше?» в сообщении не участвуют, ссылок нет.
 */
export class StreamCompletedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { streamId } = payload;
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) return stream;
    const { title, topicRemovalDay } = stream.value;
    return ok({
      streamTitle: title,
      ...(topicRemovalDay === undefined ? {} : { topicRemovalDay }),
    });
  }
}
