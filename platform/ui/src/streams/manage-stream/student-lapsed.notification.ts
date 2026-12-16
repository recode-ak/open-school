import {
  GetStreamUcDef,
  ListAbandonmentRecipientsUcDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import {
  INACTIVITY_EXAMPLE,
  LONG_STREAM_TITLE,
  StreamTitle,
} from '../shared/inactivity-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';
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
 * имени студента (не прочиталось — без него). Ссылка — карточка потока.
 */
export const StudentLapsedNotificationDef = NotificationDef.define({
  name: 'studentLapsed',
  label: 'Ты перестал учиться',
  description:
    'Студенту сообщают, что записано «перестал учиться» в потоке: прогресс сохранён; вернуться в этот поток — написать ментору, в другой — открыть курс и выбрать поток. Ссылка — карточка потока.',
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
  reads: [GetStreamUcDef],
  data: v.object({
    streamTitle: v.optional(StreamTitle),
  }),
  links: () => [StreamCardScreenDef],
  examples: {
    lapsed: {
      label: 'Перестал учиться',
      description: 'Запись платформы по сроку без занятий потока.',
      payload: EXAMPLE_PAYLOAD,
      data: { streamTitle: INACTIVITY_EXAMPLE.streamTitle },
    },
    long: {
      label: 'Длинное название',
      description: 'Длинное название потока — проверка лимитов сообщения.',
      payload: EXAMPLE_PAYLOAD,
      data: { streamTitle: LONG_STREAM_TITLE },
    },
  },
});
