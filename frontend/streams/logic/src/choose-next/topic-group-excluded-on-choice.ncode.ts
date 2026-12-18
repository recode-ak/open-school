import type { TopicGroupExcludedOnChoiceNotificationDef } from '@o-scl/ui';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';
import { TopicExclusionData } from './topic-exclusion-data';

type Note = typeof TopicGroupExcludedOnChoiceNotificationDef;

/**
 * Код `topicGroupExcludedOnChoice` (смена выбора после удаления темы): данные
 * и ссылки — общие с поводом удаления темы (`TopicExclusionData`).
 *
 * @see ./topic-group-excluded.ncode.test.ts
 */
export class TopicGroupExcludedOnChoiceNotificationCode extends NotificationCode<Note> {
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
