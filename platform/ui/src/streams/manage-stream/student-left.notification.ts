import {
  GetStreamUcDef,
  ListAbandonmentRecipientsUcDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import {
  INACTIVITY_EXAMPLE,
  StreamTitle,
  StudentName,
} from '../shared/inactivity-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';
import { StreamCardScreenDef } from '../view-stream/stream-card.screen';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  studentId: NOTICE_EXAMPLE_IDS.student,
  userId: NOTICE_EXAMPLE_IDS.user,
  streamId: NOTICE_EXAMPLE_IDS.stream,
  who: 'self',
  cause: 'voluntary',
};

/**
 * Ментор потока узнаёт, что студент ушёл сам. Адресата выбирает
 * `ListAbandonmentRecipientsUcDef`: поле `mentorId` — только у самовыхода; у
 * записи платформы адресаты в других полях (`userId`, `lapseMentorId` — их
 * читают `studentLapsed` и `lapseRecorded`), у прежних записей ментора ответ
 * пуст — тогда этого сообщения нет.
 */
export const StudentLeftNotificationDef = NotificationDef.define({
  name: 'studentLeft',
  label: 'Студент покинул учёбу',
  description:
    'Ментору потока сообщают, что студент покинул учёбу по собственному желанию.',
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
    fields: ['mentorId'],
  },
  reads: [GetUsersByIdsUcDef, GetStreamUcDef],
  data: v.object({
    studentName: StudentName,
    streamTitle: StreamTitle,
  }),
  links: () => [StreamCardScreenDef],
  examples: {
    left: {
      label: 'Студент ушёл',
      description: 'Студент покинул поток по собственному желанию.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        studentName: INACTIVITY_EXAMPLE.studentName,
        streamTitle: INACTIVITY_EXAMPLE.streamTitle,
      },
    },
    noName: {
      label: 'Без имени',
      description: 'Профиля студента нет — представление пишет «Студент».',
      payload: EXAMPLE_PAYLOAD,
      data: { streamTitle: INACTIVITY_EXAMPLE.streamTitle },
    },
  },
});
