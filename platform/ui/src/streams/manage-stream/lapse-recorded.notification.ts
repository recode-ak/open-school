import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  ListAbandonmentRecipientsUcDef,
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
import { LapseDays, PauseLastDay } from '../shared/lapse-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';
import { StudentCardScreenDef } from '../view-stream-students/student-card.screen';

/** Payload примеров: по нему код уведомления строит переход (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  studentId: NOTICE_EXAMPLE_IDS.student,
  userId: NOTICE_EXAMPLE_IDS.user,
  streamId: NOTICE_EXAMPLE_IDS.stream,
  who: 'platform',
  cause: 'inactivity',
};

/**
 * Ментор потока узнаёт, что платформа записала «перестал учиться»: кто, в
 * каком потоке, сколько дней не было занятий, что предупреждения были и что
 * вернуть в поток может он. Адресата выбирает `ListAbandonmentRecipientsUcDef`
 * (поле `lapseMentorId` — только у записи платформы); имя, поток и дни
 * читаются от имени ментора (нет имени — «Студент», потока — без названия,
 * простоя — без дней; была пауза в простое — «не считая паузы по …»).
 * Ссылка — карточка студента с выбывшими: там «Вернуть в поток».
 */
export const LapseRecordedNotificationDef = NotificationDef.define({
  name: 'lapseRecorded',
  label: 'Записали «перестал учиться»',
  description:
    'Ментору потока сообщают, что записано «перестал учиться»: имя студента, поток, сколько дней не было занятий (не прочитано — без числа; была пауза в простое — «не считая паузы по …») и что предупреждения были; вернуть в поток может ментор — ссылка на карточку студента.',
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
    fields: ['lapseMentorId'],
  },
  reads: [GetUsersByIdsUcDef, GetStreamUcDef, GetStudentIdleUcDef],
  data: v.object({
    studentName: StudentName,
    streamTitle: v.optional(StreamTitle),
    days: v.optional(LapseDays),
    pauseLastDay: v.optional(PauseLastDay),
  }),
  links: () => [StudentCardScreenDef],
  examples: {
    named: {
      label: 'С именем и днями',
      description: 'Запись платформы: 34 дн. без занятий, предупреждения были.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        studentName: INACTIVITY_EXAMPLE.studentName,
        streamTitle: INACTIVITY_EXAMPLE.streamTitle,
        days: 34,
      },
    },
    afterPause: {
      label: 'После паузы',
      description: 'В простое была пауза: дни без неё, «не считая паузы по …».',
      payload: EXAMPLE_PAYLOAD,
      data: {
        studentName: INACTIVITY_EXAMPLE.studentName,
        streamTitle: INACTIVITY_EXAMPLE.streamTitle,
        days: 34,
        pauseLastDay: '2026-12-23',
      },
    },
    noDays: {
      label: 'Без дней',
      description:
        'Простой не прочитан — текст без числа дней; профиля нет — «Студент».',
      payload: EXAMPLE_PAYLOAD,
      data: { streamTitle: INACTIVITY_EXAMPLE.streamTitle },
    },
    long: {
      label: 'Длинное название и имя',
      description:
        'Длинное название потока и длинное имя студента — проверка лимитов сообщения.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        studentName: LONG_STUDENT_NAME,
        streamTitle: LONG_STREAM_TITLE,
        days: 94,
      },
    },
  },
});
