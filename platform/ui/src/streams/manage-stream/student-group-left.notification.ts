import {
  GetStreamUcDef,
  ListStreamGroupRecipientsUcDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import {
  INACTIVITY_EXAMPLE,
  LONG_STREAM_TITLE,
  LONG_STUDENT_NAME,
  StreamTitle,
  StudentName,
} from '../shared/inactivity-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';
import { MARKDOWN_NAME } from '../shared/student-group-data';
import { StreamCardScreenDef } from '../view-stream/stream-card.screen';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  studentId: NOTICE_EXAMPLE_IDS.student,
  userId: NOTICE_EXAMPLE_IDS.user,
  streamId: NOTICE_EXAMPLE_IDS.stream,
};

/**
 * Ментор потока и организаторы школы узнают, что студент вышел из группы
 * студентов школы. Статус записи не меняется: уход из группы — не уход с
 * потока. Получателя выбирает `ListStreamGroupRecipientsUcDef` по `streamId`
 * из payload (организаторы и ментор, без повторов), имя — из профиля, название
 * потока — из `GetStreamUcDef`; ссылка ведёт на карточку потока.
 */
export const StudentGroupLeftNotificationDef = NotificationDef.define({
  name: 'studentGroupLeft',
  label: 'Студент покинул группу',
  description:
    'Ментору потока и организаторам школы сообщают, что студент вышел из группы студентов школы: имя студента, название потока и ссылка на карточку потока.',
  event: StudentEvents.leftGroup,
  recipients: {
    from: 'query',
    uc: ListStreamGroupRecipientsUcDef,
    input: { streamId: 'streamId' },
    fields: ['userId'],
  },
  reads: [GetUsersByIdsUcDef, GetStreamUcDef],
  data: v.object({
    studentName: StudentName,
    streamTitle: StreamTitle,
  }),
  links: () => [StreamCardScreenDef],
  examples: {
    left: {
      label: 'Студент вышел из группы',
      description: 'Студент вышел из группы студентов, запись на потоке жива.',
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
    long: {
      label: 'Длинное название и имя',
      description:
        'Длинное название потока и длинное имя студента — проверка лимитов мессенджера.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        studentName: LONG_STUDENT_NAME,
        streamTitle: LONG_STREAM_TITLE,
      },
    },
    markdown: {
      label: 'Спецсимволы MarkdownV2',
      description: 'Имя студента со спецсимволами MarkdownV2 — экранирование.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        studentName: MARKDOWN_NAME,
        streamTitle: INACTIVITY_EXAMPLE.streamTitle,
      },
    },
  },
});
