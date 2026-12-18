import {
  GetStreamUcDef,
  ListTopicChoiceExclusionsUcDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { NotificationDef } from 'dmg-ui';
import { SchoolHubScreenDef } from '../../school/explore-school/school-hub.screen';
import { StreamNextScreenDef } from './stream-next.screen';
import {
  TOPIC_EXCLUDED_IDS,
  TopicGroupExcludedData,
  TopicGroupExcludedExamples,
} from './topic-group-excluded-data';

/**
 * То же сообщение о выводе из группы, что `topicGroupExcluded` (SC-12, К-15),
 * по второму поводу: выпускник сменил выбор «что дальше» («Пока не решил»)
 * после удаления темы потока — оснований остаться больше нет (П-5). Получатели
 * — `ListTopicChoiceExclusionsUcDef`: тот же вывод, по которому бот исключает
 * (`ListGroupExclusionsUcDef`), но только если тема потока записи удалена —
 * убранный при пересмотре выпускник с живой темой сообщения не получает (V1
 * ревью Ф4); пусто — сообщения нет, при каждой смене выбора — запрос.
 */
export const TopicGroupExcludedOnChoiceNotificationDef = NotificationDef.define(
  {
    name: 'topicGroupExcludedOnChoice',
    label: 'Ты больше не в группе студентов',
    description:
      'Выпускнику, который после удаления темы потока сменил выбор «что дальше» и остался без оснований, сообщают о выводе из группы студентов — тем же текстом, что при удалении темы.',
    event: StudentEvents.nextPreferenceChosen,
    recipients: {
      from: 'query',
      uc: ListTopicChoiceExclusionsUcDef,
      input: { studentId: 'studentId' },
      fields: ['person'],
    },
    reads: [GetStreamUcDef],
    data: TopicGroupExcludedData,
    links: () => [StreamNextScreenDef, SchoolHubScreenDef],
    examples: TopicGroupExcludedExamples.of({
      studentId: TOPIC_EXCLUDED_IDS.student,
      userId: TOPIC_EXCLUDED_IDS.user,
      streamId: TOPIC_EXCLUDED_IDS.stream,
      moduleId: TOPIC_EXCLUDED_IDS.module,
      preference: 'undecided',
    }),
  },
);
