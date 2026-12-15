import {
  GetStreamUcDef,
  ListStreamMentorsUcDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { ENROLLMENT_REQUEST_EXAMPLE } from '../shared/enrollment-request-data';
import {
  LONG_STREAM_TITLE,
  LONG_STUDENT_NAME,
  StreamTitle,
  StudentName,
} from '../shared/inactivity-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';
import { MARKDOWN_STREAM_TITLE } from '../shared/stream-topic-data';
import { MARKDOWN_NAME } from '../shared/student-group-data';
import { StudentCardScreenDef } from '../view-stream-students/student-card.screen';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  studentId: NOTICE_EXAMPLE_IDS.student,
  userId: NOTICE_EXAMPLE_IDS.user,
  streamId: NOTICE_EXAMPLE_IDS.stream,
  moduleId: NOTICE_EXAMPLE_IDS.module,
};

/**
 * Ментор узнаёт о новом студенте: человек записался в поток, который в наборе.
 * Получателя выбирает `ListStreamMentorsUcDef` по потоку из события; ссылка
 * ведёт на «Студенты потока». Заявка в идущий поток — другое уведомление.
 */
export const StudentEnrolledNotificationDef = NotificationDef.define({
  name: 'studentEnrolled',
  label: 'Новый студент',
  description:
    'Ментору потока сообщают, что в его поток записался новый студент: имя и название потока; ссылка на «Студенты потока».',
  event: StudentEvents.enrolled,
  recipients: {
    from: 'query',
    uc: ListStreamMentorsUcDef,
    input: { streamId: 'streamId' },
    fields: ['mentorId'],
  },
  reads: [GetUsersByIdsUcDef, GetStreamUcDef],
  data: v.object({ studentName: StudentName, streamTitle: StreamTitle }),
  links: () => [StudentCardScreenDef],
  examples: {
    enrolled: {
      label: 'Новый студент',
      description: 'Студент записался в поток, который в наборе.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        studentName: ENROLLMENT_REQUEST_EXAMPLE.studentName,
        streamTitle: ENROLLMENT_REQUEST_EXAMPLE.streamTitle,
      },
    },
    noName: {
      label: 'Без имени',
      description: 'Профиля студента нет — представление пишет «Студент».',
      payload: EXAMPLE_PAYLOAD,
      data: { streamTitle: ENROLLMENT_REQUEST_EXAMPLE.streamTitle },
    },
    long: {
      label: 'Длинное имя и название',
      description:
        'Длинные имя и название потока — проверка лимитов сообщения мессенджера.',
      payload: EXAMPLE_PAYLOAD,
      data: { studentName: LONG_STUDENT_NAME, streamTitle: LONG_STREAM_TITLE },
    },
    markdown: {
      label: 'Спецсимволы MarkdownV2',
      description:
        'Имя и название потока со спецсимволами MarkdownV2 — проверка экранирования.',
      payload: EXAMPLE_PAYLOAD,
      data: { studentName: MARKDOWN_NAME, streamTitle: MARKDOWN_STREAM_TITLE },
    },
  },
});
