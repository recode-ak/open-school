import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  ListAbandonmentRecipientsUcDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { ReturnRequestConfirmScreenDef } from '../request-return/return-request-confirm.screen';
import {
  INACTIVITY_EXAMPLE,
  LONG_STREAM_TITLE,
  StreamTitle,
} from '../shared/inactivity-data';
import { LapseDays, PauseLastDay } from '../shared/lapse-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';
import { RETURN_REQUEST_TEXTS } from '../shared/return-request-data';
import { StreamCardScreenDef } from '../view-stream/stream-card.screen';

/** Payload примеров: по нему код уведомления строит переход (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  studentId: NOTICE_EXAMPLE_IDS.student,
  userId: NOTICE_EXAMPLE_IDS.user,
  streamId: NOTICE_EXAMPLE_IDS.stream,
  who: 'platform',
  cause: 'inactivity',
};

/**
 * Студент узнаёт, что платформа записала «перестал учиться» по сроку без
 * занятий потока: прогресс сохранён, вернуться в этот поток — через ментора,
 * в другой — через курс. Адресата выбирает `ListAbandonmentRecipientsUcDef`
 * (поле `userId` — только у записи платформы); название потока читается от
 * имени студента (не прочиталось — без него); была пауза в простое — дни и её
 * последний день (`getStudentIdle`, К4). Ссылки — подтверждение просьбы
 * вернуться (сторис `requestReturn`; действие уведомления — одно нажатие без
 * подтверждения, spec § 6) и карточка потока.
 */
export const StudentLapsedNotificationDef = NotificationDef.define({
  name: 'studentLapsed',
  label: 'Ты перестал учиться',
  description:
    'Студенту сообщают, что записано «перестал учиться» в потоке (после паузы в простое — строка «Занятий не было N дн., не считая паузы по …»): прогресс сохранён; вернуться в этот поток — написать ментору, в другой — открыть курс и выбрать поток; строка о просьбе вернуться. Ссылки — подтверждение просьбы и карточка потока.',
  event: StudentEvents.abandoned,
  recipients: {
    from: 'query',
    uc: ListAbandonmentRecipientsUcDef,
    input: {
      streamId: 'streamId',
      userId: 'userId',
      who: 'who',
      cause: 'cause',
    },
    fields: ['userId'],
  },
  reads: [GetStreamUcDef, GetStudentIdleUcDef],
  data: v.object({
    streamTitle: v.optional(StreamTitle),
    days: v.optional(LapseDays),
    pauseLastDay: v.optional(PauseLastDay),
  }),
  links: () => [
    {
      screen: ReturnRequestConfirmScreenDef,
      label: RETURN_REQUEST_TEXTS.button,
    },
    StreamCardScreenDef,
  ],
  examples: {
    lapsed: {
      label: 'Перестал учиться',
      description: 'Запись платформы по сроку без занятий потока.',
      payload: EXAMPLE_PAYLOAD,
      data: { streamTitle: INACTIVITY_EXAMPLE.streamTitle },
    },
    afterPause: {
      label: 'После паузы',
      description:
        'В этом простое была пауза по 23 дек.: строка дней — без неё, «не считая паузы по 23 дек.».',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: INACTIVITY_EXAMPLE.streamTitle,
        days: 34,
        pauseLastDay: '2026-12-23',
      },
    },
    long: {
      label: 'Длинное название',
      description: 'Длинное название потока — проверка лимитов сообщения.',
      payload: EXAMPLE_PAYLOAD,
      data: { streamTitle: LONG_STREAM_TITLE },
    },
  },
});
