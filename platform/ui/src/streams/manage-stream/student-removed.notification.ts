import {
  GetStreamUcDef,
  ListAbandonmentRecipientsUcDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { INACTIVITY_EXAMPLE, StreamTitle } from '../shared/inactivity-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';
import { StreamCardScreenDef } from '../view-stream/stream-card.screen';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  studentId: NOTICE_EXAMPLE_IDS.student,
  userId: NOTICE_EXAMPLE_IDS.user,
  streamId: NOTICE_EXAMPLE_IDS.stream,
  who: 'mentor',
  cause: 'inactivity',
};

/**
 * Студента сняли с учёбы — он узнаёт об этом сам: текст различает, снял ли его
 * ментор по своему решению (`byMentor`) или система за бездействие. Адресата
 * выбирает `ListAbandonmentRecipientsUcDef`: при добровольном уходе её ответ
 * пуст, поэтому уведомления нет. Ссылка ведёт на карточку потока.
 */
export const StudentRemovedNotificationDef = NotificationDef.define({
  name: 'studentRemoved',
  label: 'Ты снят с учёбы',
  description:
    'Студенту сообщают, что его сняли с учёбы в потоке: по решению ментора — с просьбой написать ему, если это ошибка; за бездействие — с напоминанием, что прогресс сохранён и вернуться можно через ментора.',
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
    streamTitle: StreamTitle,
    byMentor: v.pipe(
      v.boolean(),
      v.description(
        'Студента снял ментор по своему решению; нет — снят за бездействие',
      ),
    ),
  }),
  links: () => [StreamCardScreenDef],
  examples: {
    removed: {
      label: 'Снят за бездействие',
      description: 'Студента сняли с потока за бездействие.',
      payload: EXAMPLE_PAYLOAD,
      data: { streamTitle: INACTIVITY_EXAMPLE.streamTitle, byMentor: false },
    },
    otherStream: {
      label: 'Другой поток',
      description: 'Название другого потока — текст тот же.',
      payload: EXAMPLE_PAYLOAD,
      data: { streamTitle: 'Python с нуля — весна', byMentor: false },
    },
    byMentor: {
      label: 'Снял ментор',
      description:
        'Ментор снял студента по своему решению: сообщение зовёт написать ментору, если это ошибка.',
      payload: { ...EXAMPLE_PAYLOAD, cause: 'by_mentor' },
      data: { streamTitle: INACTIVITY_EXAMPLE.streamTitle, byMentor: true },
    },
  },
});
