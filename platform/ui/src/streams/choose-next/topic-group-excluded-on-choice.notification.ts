import {
  GetStreamUcDef,
  ListGroupExclusionsUcDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { NotificationDef } from 'dmg-ui';
import { SchoolHubScreenDef } from '../../school/explore-school/school-hub.screen';
import { StreamNextScreenDef } from './stream-next.screen';
import {
  TOPIC_EXCLUDED_IDS,
  TopicGroupExcludedData,
  topicGroupExcludedExamples,
} from './topic-group-excluded-data';

/**
 * То же сообщение о выводе из группы, что `topicGroupExcluded` (SC-12, К-15),
 * по второму поводу: выпускник сменил выбор «что дальше» («Пока не решил»)
 * после удаления темы потока — оснований остаться больше нет (П-5). Получатели
 * — тот же список, по которому бот исключает (`ListGroupExclusionsUcDef`):
 * пусто — сообщения нет, при каждой смене выбора — запрос.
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
      uc: ListGroupExclusionsUcDef,
      input: { studentId: 'studentId' },
      fields: ['person'],
    },
    reads: [GetStreamUcDef],
    data: TopicGroupExcludedData,
    links: () => [StreamNextScreenDef, SchoolHubScreenDef],
    examples: topicGroupExcludedExamples({
      studentId: TOPIC_EXCLUDED_IDS.student,
      userId: TOPIC_EXCLUDED_IDS.user,
      streamId: TOPIC_EXCLUDED_IDS.stream,
      moduleId: TOPIC_EXCLUDED_IDS.module,
      preference: 'undecided',
    }),
  },
);
