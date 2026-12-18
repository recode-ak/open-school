import {
  GetStreamUcDef,
  ListStreamLearnersUcDef,
  StreamEvents,
} from '@o-scl/domain/stream/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { StudyHubScreenDef } from '../../learning/my-study/study-hub.screen';
import { LONG_STREAM_TITLE, StreamTitle } from '../shared/inactivity-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';
import {
  MARKDOWN_STREAM_TITLE,
  STREAM_TOPIC_EXAMPLE,
} from '../shared/stream-topic-data';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = { streamId: NOTICE_EXAMPLE_IDS.stream };

/**
 * Студент узнаёт, что поток начался: получатели — учащиеся потока
 * (`ListStreamLearnersUcDef`; без первого шага в программе учащихся нет —
 * сообщения нет). Название потока обязательно (`getStream`): не прочиталось
 * — уведомления нет. Ссылка — «Моя учёба» с записью этого потока, подпись —
 * «🎓 Начать учёбу» (что сделать, а не куда); кнопки группы нет.
 */
export const StreamLaunchedNotificationDef = NotificationDef.define({
  name: 'streamLaunched',
  label: '🚀 Поток начался',
  description:
    'Студентам, которые учатся в потоке, сообщают о его запуске: название потока, первый шаг уже ждёт; ссылка «🎓 Начать учёбу» на «Моя учёба» с записью этого потока и строка, что за ней.',
  event: StreamEvents.launched,
  recipients: {
    from: 'query',
    uc: ListStreamLearnersUcDef,
    input: { streamId: 'streamId' },
    fields: ['userId'],
  },
  reads: [GetStreamUcDef],
  data: v.object({ streamTitle: StreamTitle }),
  links: () => [{ screen: StudyHubScreenDef, label: '🎓 Начать учёбу' }],
  examples: {
    launched: {
      label: 'Поток начался',
      description:
        'Ментор запустил поток: первый шаг ждёт, «🎓 Начать учёбу» ведёт в «Мою учёбу».',
      payload: EXAMPLE_PAYLOAD,
      data: { streamTitle: STREAM_TOPIC_EXAMPLE.streamTitle },
    },
    long: {
      label: 'Длинное название',
      description:
        'Длинное название потока — проверка лимита сообщения мессенджера.',
      payload: EXAMPLE_PAYLOAD,
      data: { streamTitle: LONG_STREAM_TITLE },
    },
    markdown: {
      label: 'Спецсимволы MarkdownV2',
      description:
        'Название потока со спецсимволами MarkdownV2 — экранирование.',
      payload: EXAMPLE_PAYLOAD,
      data: { streamTitle: MARKDOWN_STREAM_TITLE },
    },
  },
});
