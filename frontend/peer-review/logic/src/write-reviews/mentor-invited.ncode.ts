import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import {
  type MentorInvitedNotificationDef,
  ReviewCampaignScreenDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof MentorInvitedNotificationDef;

/** Код `mentorInvited`: название потока и имя подопечного читаются от имени ментора; нет профиля — данные без имени. */
export class MentorInvitedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const stream = await read(GetStreamUcDef, { streamId: payload.scopeId });
    if (!stream.ok) return stream;
    const users = await read(GetUsersByIdsUcDef, {
      userIds: [payload.subjectId],
    });
    if (!users.ok) return users;
    const name = users.value.find(
      (user) => user.uuid === payload.subjectId,
    )?.name;
    return ok({
      context: payload.context,
      title: stream.value.title,
      outcome: payload.subjectOutcome,
      ...(name === undefined ? {} : { name }),
    });
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [ReviewCampaignScreenDef.at({ campaignId: payload.campaignId })];
  }
}
