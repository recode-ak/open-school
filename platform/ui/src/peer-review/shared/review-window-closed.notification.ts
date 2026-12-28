import {
  GetWindowMissUcDef,
  ListWindowMissersUcDef,
  PEER_REVIEW_TASK_KINDS,
} from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { TaskMarkEvents } from '@o-scl/domain/task/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import {
  LONG_STREAM_TITLE,
  StreamTitle,
} from '../../streams/shared/inactivity-data';
import { reviewCount } from './review-data';

/** Payload примеров: задача окна студента, закрытая «истекло» (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  kind: PEER_REVIEW_TASK_KINDS.subjectReviews,
  key: '00000000-0000-4000-8000-0000000e0401',
  refs: {
    campaignId: '00000000-0000-4000-8000-0000000e0401',
    streamId: '00000000-0000-4000-8000-0000000e0403',
    subjectId: '00000000-0000-4000-8000-0000000e0402',
  },
  executorId: '00000000-0000-4000-8000-0000000e0402',
};

/** Payload примеров ментора: его задача того же окна. */
const MENTOR_PAYLOAD = {
  ...EXAMPLE_PAYLOAD,
  kind: PEER_REVIEW_TASK_KINDS.mentorReview,
  executorId: '00000000-0000-4000-8000-0000000e0404',
};

const TITLE = 'Fullstack JavaScript — осень';
const CLOSED_ON = '21 дек.';

/**
 * Окно отзывов закрылось, а человек написал не всем (SC-6 шаг 3, В4-A): днём
 * в пределах часа после закрытия, ночное — утром, после 9:00 по школе (так
 * закрывает сверка) — ему одному, без кнопок. Событие — задача окна
 * закрыта «истекло» (`task.task-mark.expired`); получатель — исполнитель, если
 * написал не всем (`listWindowMissers`, окно не пишется — ментор и субъект
 * одного окна получают оба); что не написано — `getWindowMiss` от его имени. Студенту с одним адресатом
 * (ментором) — «Отзыв ментору не написан.», с несколькими — «Написано: N из
 * M.»; ментору — что отзыв о подопечном не написан, с именем. День закрытия —
 * в зоне человека (D-90), без года. Название потока и имя подопечного
 * читаются от имени человека: не прочиталось — без названия, имя —
 * «Студент».
 */
export const ReviewWindowClosedNotificationDef = NotificationDef.define({
  name: 'reviewWindowClosed',
  label: 'Окно отзывов закрылось',
  description:
    'Ментору или студенту, который не написал все свои отзывы, сообщают, что окно отзывов по потоку закрылось и в какой день: ментору — что отзыв о подопечном не написан, студенту — что отзыв ментору не написан или сколько написано из скольких. Написавшему всё сообщения нет; кнопок нет.',
  event: TaskMarkEvents.expired,
  recipients: {
    from: 'query',
    uc: ListWindowMissersUcDef,
    input: { kind: 'kind', refs: 'refs', executorId: 'executorId' },
    fields: ['userId'],
  },
  reads: [GetWindowMissUcDef, GetStreamUcDef, GetUsersByIdsUcDef],
  data: v.object({
    closedOn: v.pipe(
      v.string(),
      v.description(
        'День закрытия окна для людей — «21 дек.», в зоне человека',
      ),
    ),
    streamTitle: v.optional(StreamTitle),
    missing: v.variant('role', [
      v.object({
        role: v.literal('mentor'),
        name: v.pipe(
          v.string(),
          v.description('Имя подопечного; профиля нет — «Студент»'),
        ),
      }),
      v.object({
        role: v.literal('subject'),
        written: reviewCount('Сколько отзывов студент написал в окне'),
        total: reviewCount('Сколько у студента адресатов'),
      }),
    ]),
  }),
  examples: {
    subjectMentor: {
      label: 'Студент, отзыв ментору',
      description: 'Единственный адресат студента — ментор; отзыв не написан.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        closedOn: CLOSED_ON,
        streamTitle: TITLE,
        missing: { role: 'subject', written: 0, total: 1 },
      },
    },
    subjectSome: {
      label: 'Студент, написал не всем',
      description: 'Адресатов трое, написан один отзыв.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        closedOn: CLOSED_ON,
        streamTitle: TITLE,
        missing: { role: 'subject', written: 1, total: 3 },
      },
    },
    mentor: {
      label: 'Ментор, отзыв о подопечном',
      description: 'Ментор не написал отзыв о подопечном.',
      payload: MENTOR_PAYLOAD,
      data: {
        closedOn: CLOSED_ON,
        streamTitle: TITLE,
        missing: { role: 'mentor', name: 'Иван Петров' },
      },
    },
    long: {
      label: 'Длинное название потока',
      description: 'Название потока предельной длины — проверка лимитов.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        closedOn: CLOSED_ON,
        streamTitle: LONG_STREAM_TITLE,
        missing: { role: 'subject', written: 0, total: 1 },
      },
    },
    noTitle: {
      label: 'Без названия потока',
      description: 'Название не прочиталось: сообщение без него.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        closedOn: '27 мая',
        missing: { role: 'subject', written: 0, total: 1 },
      },
    },
  },
});
