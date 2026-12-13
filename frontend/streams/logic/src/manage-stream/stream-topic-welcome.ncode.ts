import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { LocalZone } from '@o-scl/kernel';
import type { StreamTopicWelcomeNotificationDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof StreamTopicWelcomeNotificationDef;

/**
 * Код `streamTopicWelcome`: название потока, момент старта и место — из
 * `getStream` по `streamId` события (читает система: у места
 * получателя-человека нет); день и время старта — по зоне школы, полученной
 * при сборке (старт потока — в зоне школы, у уведомления зоны места нет).
 * Ссылок нет — приветствие видит вся группа (UI-41).
 */
export class StreamTopicWelcomeNotificationCode extends NotificationCode<Note> {
  private readonly zone: LocalZone;

  constructor(schoolTimeZone: string) {
    super();
    this.zone = LocalZone.of(schoolTimeZone);
  }

  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { streamId } = payload;
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) return stream;
    const { title, startDate, venue } = stream.value;
    return ok({
      streamTitle: title,
      startDay: this.zone.dayOf(startDate),
      startTime: this.zone.formatTime(startDate),
      ...(venue === undefined ? {} : { venue }),
    });
  }

  override links(
    _data: unknown,
    _payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [];
  }
}
