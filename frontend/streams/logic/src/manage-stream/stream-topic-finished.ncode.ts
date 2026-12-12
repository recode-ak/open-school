import { GetStreamUcDef, StreamErrors } from '@o-scl/domain/stream/contract';
import type { StreamTopicFinishedNotificationDef } from '@o-scl/ui';
import { err, ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof StreamTopicFinishedNotificationDef;

/**
 * Код `streamTopicFinished`: название потока и день удаления темы — из
 * `getStream` по `streamId` события (читает система: у места получателя-человека
 * нет). Дня нет — тему сняли, сообщение не уходит.
 * Ссылок нет — сообщение видит вся группа (UI-41).
 */
export class StreamTopicFinishedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { streamId } = payload;
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) return stream;
    const { title, topicRemovalDay } = stream.value;
    // Другого способа пропустить доставку у `NotificationCode` нет: в логе будет
    // `STREAM_NOT_FOUND` — тема снята между выбором места и чтением (гонка со
    // сменой группы).
    if (topicRemovalDay === undefined) {
      return err(StreamErrors.NOT_FOUND.make({ streamId }));
    }
    return ok({ streamTitle: title, topicRemovalDay });
  }

  override links(
    _data: unknown,
    _payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [];
  }
}
