import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import {
  ReviewCampaignScreenDef,
  type SubjectInvitedNotificationDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof SubjectInvitedNotificationDef;

/** Код `subjectInvited`: название потока читается от имени получателя, контекст и исход — из payload; ссылка — кампания. */
export class SubjectInvitedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const stream = await read(GetStreamUcDef, { streamId: payload.scopeId });
    if (!stream.ok) return stream;
    return ok({
      context: payload.context,
      title: stream.value.title,
      outcome: payload.subjectOutcome,
    });
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [ReviewCampaignScreenDef.at({ campaignId: payload.campaignId })];
  }
}
