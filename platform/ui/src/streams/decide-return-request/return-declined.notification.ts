import { GetStreamUcDef, StudentEvents } from '@o-scl/domain/stream/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import {
  LONG_DECLINE_REASON,
  MARKDOWN_DECLINE_REASON,
} from '../shared/enrollment-request-data';
import { LONG_STREAM_TITLE, StreamTitle } from '../shared/inactivity-data';
import {
  RETURN_REQUEST_EXAMPLE,
  RETURN_REQUEST_TEXTS,
} from '../shared/return-request-data';
import { StreamCardScreenDef } from '../view-stream/stream-card.screen';

/** Payload примеров: по нему код уведомления строит переход (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  studentId: RETURN_REQUEST_EXAMPLE.studentId,
  userId: RETURN_REQUEST_EXAMPLE.userId,
  streamId: RETURN_REQUEST_EXAMPLE.streamId,
  reason: RETURN_REQUEST_EXAMPLE.reason,
};

/**
 * Ушедший узнаёт, что ментор не принял его просьбу вернуться: причина — из
 * события, пути — попроситься снова на карточке потока или в другой поток
 * через курс. Получатель — сам человек из события; название потока читается
 * от его имени (не прочиталось — без него). Ссылка — карточка потока.
 */
export const ReturnDeclinedNotificationDef = NotificationDef.define({
  name: 'returnDeclined',
  label: 'Просьба вернуться не принята',
  description:
    'Человеку сообщают, что ментор не принял его просьбу вернуться в поток: причина ментора и пути — попроситься снова на карточке потока или открыть курс и выбрать другой поток. Ссылка — карточка потока.',
  event: StudentEvents.returnDeclined,
  recipients: { from: 'payload', fields: ['userId'] },
  reads: [GetStreamUcDef],
  data: v.object({
    streamTitle: v.optional(StreamTitle),
    reason: v.pipe(
      v.string(),
      v.description('Причина отказа, как её ввёл ментор'),
    ),
  }),
  links: () => [
    { screen: StreamCardScreenDef, label: RETURN_REQUEST_TEXTS.toStream },
  ],
  examples: {
    declined: {
      label: 'Не принята',
      description: 'Ментор отклонил просьбу и назвал причину.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: RETURN_REQUEST_EXAMPLE.streamTitle,
        reason: RETURN_REQUEST_EXAMPLE.reason,
      },
    },
    long: {
      label: 'Длинные название и причина',
      description:
        'Длинное название потока и причина предельной длины (500 символов) — проверка лимитов сообщения.',
      payload: { ...EXAMPLE_PAYLOAD, reason: LONG_DECLINE_REASON },
      data: { streamTitle: LONG_STREAM_TITLE, reason: LONG_DECLINE_REASON },
    },
    markdown: {
      label: 'Спецсимволы MarkdownV2',
      description:
        'Причина со спецсимволами MarkdownV2 — проверка экранирования.',
      payload: { ...EXAMPLE_PAYLOAD, reason: MARKDOWN_DECLINE_REASON },
      data: {
        streamTitle: RETURN_REQUEST_EXAMPLE.streamTitle,
        reason: MARKDOWN_DECLINE_REASON,
      },
    },
    noTitle: {
      label: 'Без названия потока',
      description: 'Название не прочиталось: текст без него.',
      payload: EXAMPLE_PAYLOAD,
      data: { reason: RETURN_REQUEST_EXAMPLE.reason },
    },
  },
});
