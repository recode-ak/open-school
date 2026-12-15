import {
  GetGroupInviteUcDef,
  GetStreamUcDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { StudyHubScreenDef } from '../../learning/my-study/study-hub.screen';
import { ENROLLMENT_REQUEST_EXAMPLE } from '../shared/enrollment-request-data';
import {
  GROUP_INVITE_EXAMPLE_URL,
  GROUP_INVITE_TEXTS,
  GroupInviteUrlField,
} from '../shared/group-invite-data';
import { LONG_STREAM_TITLE, StreamTitle } from '../shared/inactivity-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';
import { MARKDOWN_STREAM_TITLE } from '../shared/stream-topic-data';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  studentId: NOTICE_EXAMPLE_IDS.student,
  userId: NOTICE_EXAMPLE_IDS.user,
  streamId: NOTICE_EXAMPLE_IDS.stream,
  moduleId: NOTICE_EXAMPLE_IDS.module,
};

/**
 * Студент узнаёт, что ментор принял его заявку в идущий поток. Получатель —
 * сам студент из события. Ссылка в группу читает `GetGroupInviteUcDef` от имени
 * студента: есть — кнопка «Войти в группу», нет или отказ — уведомление уходит
 * без неё. Название потока не прочиталось — уведомление уходит без него.
 * Ссылка на экран — «Моя учёба» с записью этого потока, подпись — «🎓 Начать
 * учёбу» (что сделать, а не куда).
 */
export const EnrollmentApprovedNotificationDef = NotificationDef.define({
  name: 'enrollmentApproved',
  label: 'Заявка принята',
  description:
    'Студенту сообщают, что ментор принял его заявку в идущий поток: название потока (не прочиталось — текст без него); кнопка «Войти в группу» (если школа задала ссылку); ссылка «🎓 Начать учёбу» на «Моя учёба» с записью этого потока; у каждой кнопки — строка, что за ней.',
  event: StudentEvents.requestApproved,
  recipients: { from: 'payload', fields: ['userId'] },
  reads: [GetStreamUcDef, GetGroupInviteUcDef],
  data: v.object({
    streamTitle: v.optional(StreamTitle),
    inviteUrl: v.optional(GroupInviteUrlField),
  }),
  actions: {
    joinGroup: {
      label: GROUP_INVITE_TEXTS.button,
      description:
        'Ссылка школы в группу студентов с заявкой; адреса нет — кнопки нет.',
      link: 'inviteUrl',
    },
  },
  links: () => [{ screen: StudyHubScreenDef, label: '🎓 Начать учёбу' }],
  examples: {
    approved: {
      label: 'Заявка принята',
      description:
        'Ментор принял заявку в идущий поток; ссылка на группу есть: она — кнопкой «Войти в группу».',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: ENROLLMENT_REQUEST_EXAMPLE.streamTitle,
        inviteUrl: GROUP_INVITE_EXAMPLE_URL,
      },
    },
    noLink: {
      label: 'Без ссылки на группу',
      description:
        'Ссылки на группу нет: кнопки «Войти в группу» и её строки нет, остаётся «🎓 Начать учёбу».',
      payload: EXAMPLE_PAYLOAD,
      data: { streamTitle: ENROLLMENT_REQUEST_EXAMPLE.streamTitle },
    },
    long: {
      label: 'Длинное название',
      description:
        'Длинное название потока и ссылка на группу — проверка лимитов сообщения мессенджера.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: LONG_STREAM_TITLE,
        inviteUrl: GROUP_INVITE_EXAMPLE_URL,
      },
    },
    markdown: {
      label: 'Спецсимволы MarkdownV2',
      description:
        'Название потока со спецсимволами MarkdownV2 — проверка экранирования.',
      payload: EXAMPLE_PAYLOAD,
      data: { streamTitle: MARKDOWN_STREAM_TITLE },
    },
    noTitle: {
      label: 'Без названия потока',
      description:
        'Название потока не прочиталось (поток недоступен студенту): текст без названия, ссылка на группу есть.',
      payload: EXAMPLE_PAYLOAD,
      data: { inviteUrl: GROUP_INVITE_EXAMPLE_URL },
    },
  },
});
