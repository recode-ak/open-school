import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  ListStreamMentorsUcDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { ProfileScreenDef } from '../../profile/view-profile/profile.screen';
import {
  INACTIVITY_EXAMPLE,
  LONG_STREAM_TITLE,
  LONG_STUDENT_NAME,
  StreamTitle,
  StudentName,
} from '../shared/inactivity-data';
import { LapseDays, PauseLastDay } from '../shared/lapse-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';

/** Payload примеров: по нему код уведомления строит переход (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  studentId: NOTICE_EXAMPLE_IDS.student,
  userId: NOTICE_EXAMPLE_IDS.user,
  streamId: NOTICE_EXAMPLE_IDS.stream,
  days: 32,
};

/**
 * Ментор потока узнаёт, что студент всё не занимается, хотя ему было
 * предупреждение, и что через 2 дня платформа запишет «перестал учиться»;
 * совет — связаться. Получатель — `ListStreamMentorsUcDef`; имя студента,
 * название потока и пауза простоя читаются от имени ментора (нет — «Студент»,
 * без названия, без паузы); была пауза в простое — «не считая паузы по …».
 * Ссылка — профиль студента: связаться с ним.
 */
export const LapseReportedNotificationDef = NotificationDef.define({
  name: 'lapseReported',
  label: 'Студент не занимается — скоро запись',
  description:
    'Ментору потока сообщают, что студент не занимается столько-то дней (без дней паузы; была пауза в простое — «не считая паузы по …») и ему было предупреждение; через 2 дня запишем «перестал учиться». Совет — связаться; ссылка «👤 Профиль» студента.',
  event: StudentEvents.lapseReported,
  recipients: {
    from: 'query',
    uc: ListStreamMentorsUcDef,
    input: { streamId: 'streamId' },
    fields: ['mentorId'],
  },
  reads: [GetUsersByIdsUcDef, GetStreamUcDef, GetStudentIdleUcDef],
  data: v.object({
    studentName: StudentName,
    streamTitle: v.optional(StreamTitle),
    days: LapseDays,
    pauseLastDay: v.optional(PauseLastDay),
  }),
  links: () => [{ screen: ProfileScreenDef, label: '👤 Профиль' }],
  examples: {
    named: {
      label: 'С именем',
      description:
        'Студент не занимается 32 дн., предупреждение ему было: через 2 дня запишем.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        studentName: INACTIVITY_EXAMPLE.studentName,
        streamTitle: INACTIVITY_EXAMPLE.streamTitle,
        days: 32,
      },
    },
    afterPause: {
      label: 'После паузы',
      description:
        'В простое была пауза: дни без неё, «не считая паузы по …» внутри фразы — день без точки сокращения.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        studentName: INACTIVITY_EXAMPLE.studentName,
        streamTitle: INACTIVITY_EXAMPLE.streamTitle,
        days: 32,
        pauseLastDay: '2027-05-27',
      },
    },
    noName: {
      label: 'Без имени',
      description: 'Профиля студента нет — представление пишет «Студент».',
      payload: EXAMPLE_PAYLOAD,
      data: { streamTitle: INACTIVITY_EXAMPLE.streamTitle, days: 32 },
    },
    long: {
      label: 'Длинное название и имя',
      description:
        'Длинное название потока и длинное имя студента — проверка лимитов сообщения.',
      payload: { ...EXAMPLE_PAYLOAD, days: 92 },
      data: {
        studentName: LONG_STUDENT_NAME,
        streamTitle: LONG_STREAM_TITLE,
        days: 92,
      },
    },
  },
});
