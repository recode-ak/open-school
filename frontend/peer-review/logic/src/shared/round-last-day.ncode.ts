import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { LocalZone } from '@o-scl/kernel';
import {
  ReviewRoundScreenDef,
  type RoundLastDayNotificationDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof RoundLastDayNotificationDef;

/**
 * Код «Остались сутки»: докуда человек дошёл — в событии, срок — в его зоне.
 *
 * @see ./round-last-day.ncode.test.ts
 */
export class RoundLastDayNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read, place }: NotificationLoadContext<Note>) {
    const { streamId, progress, expiresAt } = payload;
    const stream = await read(GetStreamUcDef, { streamId });
    return ok({
      ...(stream.ok && { streamTitle: stream.value.title }),
      until: LocalZone.of(place.timeZone).formatDayTime(expiresAt),
      written: progress === 'not_sent',
    });
  }

  override links(
    _data: unknown,
    { askedId }: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [ReviewRoundScreenDef.at({ campaignId: askedId })];
  }
}
