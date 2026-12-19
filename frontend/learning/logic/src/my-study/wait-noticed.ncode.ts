import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import type { WaitNoticedNotificationDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { NotificationCode, type NotificationLoadContext } from 'dmg-ui';

type Note = typeof WaitNoticedNotificationDef;

/**
 * Код `waitNoticed`: чего ждёт, первое ли напоминание и сутки — из payload как
 * есть; название потока читается от имени человека (отказ — без названия:
 * весть важнее названия). Ссылок нет.
 */
export class WaitNoticedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { what, first, days, streamId } = payload;
    const stream = await read(GetStreamUcDef, { streamId });
    return ok(
      stream.ok
        ? { what, first, days, streamTitle: stream.value.title }
        : { what, first, days },
    );
  }
}
