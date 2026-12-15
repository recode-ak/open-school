import {
  GetStreamUcDef,
  GetStudentInStreamUcDef,
  ListTopicWarningRecipientsUcDef,
  StreamEvents,
} from '@o-scl/domain/stream/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { StreamNextScreenDef } from '../choose-next/stream-next.screen';
import { LONG_STREAM_TITLE, StreamTitle } from '../shared/inactivity-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';
import {
  MARKDOWN_STREAM_TITLE,
  STREAM_TOPIC_EXAMPLE,
  TopicRemovalDay,
} from '../shared/stream-topic-data';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = { streamId: NOTICE_EXAMPLE_IDS.stream };

/**
 * Напоминание выпускнику за двое суток до удаления темы: в какой день бот
 * исключит из группы и что выбрать, чтобы остаться. Получатели — те же, что у
 * «Поток завершён» (`ListTopicWarningRecipientsUcDef`): выбравшие «дальше» или
 * «повторить» и держащиеся другим основанием писем не получают. Дня может не
 * быть — тему сняли между событием и чтением. Ссылка — «Что дальше?».
 */
export const TopicRemovalSoonNotificationDef = NotificationDef.define({
  name: 'topicRemovalSoon',
  label: '⏳ Тема потока скоро удалится',
  description:
    'За двое суток до удаления темы потока выпускнику без другого основания остаться в группе студентов напоминают выбрать «Что дальше?».',
  event: StreamEvents.topicRemovalAnnounced,
  recipients: {
    from: 'query',
    uc: ListTopicWarningRecipientsUcDef,
    input: { streamId: 'streamId' },
    fields: ['userId'],
  },
  reads: [GetStreamUcDef, GetStudentInStreamUcDef],
  data: v.object({
    streamTitle: StreamTitle,
    topicRemovalDay: v.optional(TopicRemovalDay),
    canChooseNext: v.pipe(
      v.boolean(),
      v.description('Модуль пройден: «Хочу учиться дальше» доступно'),
    ),
  }),
  links: () => [StreamNextScreenDef],
  examples: {
    advanced: {
      label: 'Модуль пройден',
      description: 'Тема удалится через два дня, «дальше» доступно.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: STREAM_TOPIC_EXAMPLE.streamTitle,
        topicRemovalDay: STREAM_TOPIC_EXAMPLE.topicRemovalDay,
        canChooseNext: true,
      },
    },
    notAdvanced: {
      label: 'Модуль не пройден',
      description: '«Дальше» недоступно — только «повторить».',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: STREAM_TOPIC_EXAMPLE.streamTitle,
        topicRemovalDay: STREAM_TOPIC_EXAMPLE.topicRemovalDay,
        canChooseNext: false,
      },
    },
    noDay: {
      label: 'Дня нет',
      description: 'Тему сняли между событием и чтением — «скоро».',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: STREAM_TOPIC_EXAMPLE.streamTitle,
        canChooseNext: true,
      },
    },
    long: {
      label: 'Длинное название',
      description:
        'Длинное название потока — проверка лимита сообщения мессенджера.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: LONG_STREAM_TITLE,
        topicRemovalDay: STREAM_TOPIC_EXAMPLE.topicRemovalDay,
        canChooseNext: false,
      },
    },
    markdown: {
      label: 'Спецсимволы MarkdownV2',
      description:
        'Название потока со спецсимволами MarkdownV2 — экранирование.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: MARKDOWN_STREAM_TITLE,
        topicRemovalDay: STREAM_TOPIC_EXAMPLE.topicRemovalDay,
        canChooseNext: true,
      },
    },
  },
});
