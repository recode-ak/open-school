import {
  GetStreamUcDef,
  ListTopicWarningRecipientsUcDef,
  StreamEvents,
} from '@o-scl/domain/stream/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { LONG_STREAM_TITLE, StreamTitle } from '../shared/inactivity-data';
import {
  MARKDOWN_STREAM_TITLE,
  STREAM_TOPIC_EXAMPLE,
  TopicRemovalDay,
} from '../shared/stream-topic-data';

/**
 * Личное сообщение выпускнику завершённого потока: спасибо, что учился; до
 * какого дня останется тема и кто после неё останется в группе студентов —
 * остальных бот выведет (темы нет — остаётся до пересмотра выпускников). Получатели — `ListTopicWarningRecipientsUcDef`. Итог модуля и
 * выбор «что дальше» — отдельным сообщением; ссылок у уведомления нет.
 */
export const StreamCompletedNotificationDef = NotificationDef.define({
  name: 'streamCompleted',
  label: '🎓 Поток завершён',
  description:
    'Выпускнику, у которого после удаления темы не останется основания остаться в группе студентов, сообщают о завершении потока с благодарностью; если у потока есть тема — до какого дня она останется и кто после неё останется в группе.',
  event: StreamEvents.completed,
  recipients: {
    from: 'query',
    uc: ListTopicWarningRecipientsUcDef,
    input: { streamId: 'streamId' },
    fields: ['userId'],
  },
  reads: [GetStreamUcDef],
  data: v.object({
    streamTitle: StreamTitle,
    topicRemovalDay: v.optional(TopicRemovalDay),
  }),
  examples: {
    withTopic: {
      label: 'Тема есть',
      description:
        'Тема потока останется до названного дня — потом в группе останутся выбравшие «дальше» или «повторить», остальных бот выведет.',
      data: {
        streamTitle: STREAM_TOPIC_EXAMPLE.streamTitle,
        topicRemovalDay: STREAM_TOPIC_EXAMPLE.topicRemovalDay,
      },
    },
    noTopic: {
      label: 'Темы нет',
      description:
        'У потока нет живой темы — выпускник остаётся до пересмотра выпускников.',
      data: {
        streamTitle: STREAM_TOPIC_EXAMPLE.streamTitle,
      },
    },
    long: {
      label: 'Длинное название',
      description:
        'Длинное название потока — проверка лимита сообщения мессенджера.',
      data: {
        streamTitle: LONG_STREAM_TITLE,
        topicRemovalDay: STREAM_TOPIC_EXAMPLE.topicRemovalDay,
      },
    },
    markdown: {
      label: 'Спецсимволы MarkdownV2',
      description:
        'Название потока со спецсимволами MarkdownV2 — экранирование.',
      data: {
        streamTitle: MARKDOWN_STREAM_TITLE,
        topicRemovalDay: STREAM_TOPIC_EXAMPLE.topicRemovalDay,
      },
    },
  },
});
