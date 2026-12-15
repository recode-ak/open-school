import {
  GetStreamUcDef,
  ListStreamMentorsUcDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { StudyProgressScreenDef } from '../../learning/shared/study-progress.screen';
import {
  INACTIVITY_EXAMPLE,
  LONG_STREAM_TITLE,
  LONG_STUDENT_NAME,
  StreamTitle,
  StudentName,
} from '../shared/inactivity-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  studentId: NOTICE_EXAMPLE_IDS.student,
  userId: NOTICE_EXAMPLE_IDS.user,
  streamId: NOTICE_EXAMPLE_IDS.stream,
};

/**
 * Ментор потока узнаёт, что студент прошёл программу модуля: все шаги
 * отмечены — пора поставить итог. Ссылка ведёт на прогресс этого студента,
 * откуда ментор ставит итог. Получатель — `ListStreamMentorsUcDef`:
 * ментор у потока один, выход UC — массив из 0–1 элемента.
 */
export const ProgramFinishedNotificationDef = NotificationDef.define({
  name: 'programFinished',
  label: '🏁 Студент прошёл программу',
  description:
    'Ментору потока сообщают, что студент прошёл программу модуля, и ведут на прогресс студента: поставить итог.',
  event: StudentEvents.programFinished,
  recipients: {
    from: 'query',
    uc: ListStreamMentorsUcDef,
    input: { streamId: 'streamId' },
    fields: ['mentorId'],
  },
  reads: [GetUsersByIdsUcDef, GetStreamUcDef],
  data: v.object({
    studentName: StudentName,
    streamTitle: StreamTitle,
  }),
  links: () => [StudyProgressScreenDef],
  examples: {
    finished: {
      label: 'Программа пройдена',
      description:
        'Студент отметил все шаги модуля — ментору пора поставить итог.',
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
      data: {
        streamTitle: INACTIVITY_EXAMPLE.streamTitle,
      },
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
  },
});
