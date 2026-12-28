import { GetStreamUcDef, StudentEvents } from '@o-scl/domain/stream/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { StreamEnrollScreenDef } from '../enroll-in-stream/stream-enroll.screen';
import {
  ENROLLMENT_REQUEST_EXAMPLE,
  LONG_DECLINE_REASON,
  MARKDOWN_DECLINE_REASON,
} from '../shared/enrollment-request-data';
import { StreamTitle } from '../shared/inactivity-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  studentId: NOTICE_EXAMPLE_IDS.student,
  userId: NOTICE_EXAMPLE_IDS.user,
  streamId: NOTICE_EXAMPLE_IDS.stream,
  reason: ENROLLMENT_REQUEST_EXAMPLE.reason,
};

/**
 * Студент узнаёт, что ментор отклонил его заявку, и видит причину. Причина —
 * ввод человека, берётся из события как есть (до 500 символов). Ссылка ведёт
 * на экран записи: заявку можно подать снова. О потоке не ответил сервис —
 * сообщение без названия.
 */
export const EnrollmentDeclinedNotificationDef = NotificationDef.define({
  name: 'enrollmentDeclined',
  label: 'Заявка отклонена',
  description:
    'Студенту сообщают, что ментор отклонил его заявку в идущий поток: название потока и причина; ссылка на экран записи, где можно подать заявку снова.',
  event: StudentEvents.requestDeclined,
  recipients: { from: 'payload', fields: ['userId'] },
  reads: [GetStreamUcDef],
  data: v.object({
    streamTitle: v.optional(StreamTitle),
    reason: v.pipe(
      v.string(),
      v.description('Причина отказа, как её ввёл ментор'),
    ),
  }),
  links: () => [StreamEnrollScreenDef],
  examples: {
    declined: {
      label: 'Заявка отклонена',
      description: 'Ментор отклонил заявку и назвал причину.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: ENROLLMENT_REQUEST_EXAMPLE.streamTitle,
        reason: ENROLLMENT_REQUEST_EXAMPLE.reason,
      },
    },
    long: {
      label: 'Длинная причина',
      description:
        'Причина предельной длины (500 символов) — проверка лимитов сообщения мессенджера.',
      payload: { ...EXAMPLE_PAYLOAD, reason: LONG_DECLINE_REASON },
      data: {
        streamTitle: ENROLLMENT_REQUEST_EXAMPLE.streamTitle,
        reason: LONG_DECLINE_REASON,
      },
    },
    markdown: {
      label: 'Спецсимволы MarkdownV2',
      description:
        'Причина со спецсимволами MarkdownV2 — проверка экранирования.',
      payload: { ...EXAMPLE_PAYLOAD, reason: MARKDOWN_DECLINE_REASON },
      data: {
        streamTitle: ENROLLMENT_REQUEST_EXAMPLE.streamTitle,
        reason: MARKDOWN_DECLINE_REASON,
      },
    },
    noTitle: {
      label: 'Без названия потока',
      description:
        'Сервис о потоке не ответил: сообщение уходит без названия, причина и ссылка на месте.',
      payload: EXAMPLE_PAYLOAD,
      data: { reason: ENROLLMENT_REQUEST_EXAMPLE.reason },
    },
  },
});
