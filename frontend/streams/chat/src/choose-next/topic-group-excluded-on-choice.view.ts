import { TopicGroupExcludedOnChoiceNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { TopicGroupExcludedText } from './topic-group-excluded-text';

/** Вывод из группы по смене выбора после удаления темы (SC-12): текст — `TopicGroupExcludedText`. */
export const TopicGroupExcludedOnChoiceView = NotificationPresenter.for(
  TopicGroupExcludedOnChoiceNotificationDef,
  (data) => TopicGroupExcludedText.of(data),
);
