import {
  GetStreamUcDef,
  ListStreamGroupExclusionsUcDef,
  StreamEvents,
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
 * Выпускник, которого бот вывел из группы студентов после удаления темы
 * потока, узнаёт об этом (SC-12, К-15): тема удалена — поток закончился;
 * в группе остаются те, кто учится или выбрал «дальше» или «повторить»; путь
 * назад — выбрать «Хочу учиться дальше» («🤔 Что дальше?» этого потока) или
 * записаться на поток сам. Получатели — тот же список, по которому бот
 * исключает (`ListStreamGroupExclusionsUcDef`). Название и день завершения —
 * `getStream` от имени получателя; потока не прочитать — сообщения нет. Тот же
 * текст по выбору после удаления — `topicGroupExcludedOnChoice`.
 */
export const TopicGroupExcludedNotificationDef = NotificationDef.define({
  name: 'topicGroupExcluded',
  label: 'Ты больше не в группе студентов',
  description:
    'Выпускнику без оснований остаться сообщают о выводе из группы студентов после удаления темы потока: поток закончился, кто остаётся в группе, как вернуться — выбрать «Хочу учиться дальше» кнопкой «Что дальше?» или записаться на поток; кнопка на раздел «Школа».',
  event: StreamEvents.topicRemoved,
  recipients: {
    from: 'query',
    uc: ListStreamGroupExclusionsUcDef,
    input: { streamId: 'streamId' },
    fields: ['person'],
  },
  reads: [GetStreamUcDef],
  data: TopicGroupExcludedData,
  links: () => [StreamNextScreenDef, SchoolHubScreenDef],
  examples: TopicGroupExcludedExamples.of({
    streamId: TOPIC_EXCLUDED_IDS.stream,
  }),
});
