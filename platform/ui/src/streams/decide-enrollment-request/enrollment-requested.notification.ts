import {
  ApproveEnrollmentRequestUcDef,
  GetStreamUcDef,
  ListStreamMentorsUcDef,
  StudentErrors,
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
import { EnrollmentRequestScreenDef } from './enrollment-request.screen';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  studentId: NOTICE_EXAMPLE_IDS.student,
  userId: NOTICE_EXAMPLE_IDS.user,
  streamId: NOTICE_EXAMPLE_IDS.stream,
};

/**
 * Ментор узнаёт о заявке в идущий поток. Получателя выбирает
 * `ListStreamMentorsUcDef`; «✅ Принять» — одношаговое действие уведомления,
 * вход UC собирается из payload события. «Отклонить» действием не бывает —
 * нужна причина, поэтому решение с вводом — на экране заявки по ссылке.
 */
export const EnrollmentRequestedNotificationDef = NotificationDef.define({
  name: 'enrollmentRequested',
  label: 'Заявка в поток',
  description:
    'Ментору потока сообщают о заявке в идущий поток: имя подавшего и название потока; «Принять» одним нажатием и ссылка на экран заявки, где её можно отклонить с причиной.',
  event: StudentEvents.requested,
  recipients: {
    from: 'query',
    uc: ListStreamMentorsUcDef,
    input: { streamId: 'streamId' },
    fields: ['mentorId'],
  },
  reads: [GetUsersByIdsUcDef, GetStreamUcDef],
  data: v.object({ studentName: StudentName, streamTitle: StreamTitle }),
  links: () => [EnrollmentRequestScreenDef],
  actions: {
    approve: {
      label: '✅ Принять',
      description:
        'Принимает заявку: человек начинает учиться в потоке с первого шага, ему уходит сообщение.',
      uc: ApproveEnrollmentRequestUcDef,
      input: { streamId: 'streamId', studentId: 'studentId' },
      catches: [StudentErrors.REQUEST_NOT_PENDING],
      reply: '✅ Заявка принята — студент начал учиться.',
    },
  },
  examples: {
    request: {
      label: 'Заявка',
      description: 'Студент подал заявку в идущий поток.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        studentName: ENROLLMENT_REQUEST_EXAMPLE.studentName,
        streamTitle: ENROLLMENT_REQUEST_EXAMPLE.streamTitle,
      },
    },
    noName: {
      label: 'Без имени',
      description: 'Профиля подавшего нет — представление пишет «Студент».',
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
