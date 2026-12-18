import type * as v from 'valibot';
import type { TopicGroupExcludedData } from './topic-group-excluded-data';

/**
 * Данные сообщения о выводе после удаления темы — одни у обоих поводов
 * (`topicGroupExcluded`, `topicGroupExcludedOnChoice`): их собирает код
 * уведомления, по ним пишет текст представление.
 */
export type TopicGroupExcluded = v.InferOutput<typeof TopicGroupExcludedData>;
