import { TopicGroupExcludedNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { TopicGroupExcludedText } from './topic-group-excluded-text';

/** Вывод из группы после удаления темы потока (SC-12): текст — `TopicGroupExcludedText`. */
export const TopicGroupExcludedView = NotificationPresenter.for(
  TopicGroupExcludedNotificationDef,
  (data) => TopicGroupExcludedText.of(data),
);
