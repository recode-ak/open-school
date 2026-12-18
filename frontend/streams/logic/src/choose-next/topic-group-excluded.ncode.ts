import type { TopicGroupExcludedNotificationDef } from '@o-scl/ui';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';
import { TopicExclusionData } from './topic-exclusion-data';

type Note = typeof TopicGroupExcludedNotificationDef;

/**
 * Код `topicGroupExcluded` (удаление темы потока): данные и ссылки — общие с
 * поводом смены выбора (`TopicExclusionData`).
 *
 * @see ./topic-group-excluded.ncode.test.ts
 */
export class TopicGroupExcludedNotificationCode extends NotificationCode<Note> {
  override load({ payload, read, place }: NotificationLoadContext<Note>) {
    return TopicExclusionData.load(read, payload.streamId, place.timeZone);
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return TopicExclusionData.links(payload.streamId);
  }
}
