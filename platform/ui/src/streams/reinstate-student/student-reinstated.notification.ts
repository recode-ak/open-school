import {
  GetGroupInviteUcDef,
  GetStreamUcDef,
  GetStudentProgressUcDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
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
};

/** Счётчик шагов: целое от нуля. */
const count = (about: string) =>
  v.pipe(v.number(), v.integer(), v.minValue(0), v.description(about));

/**
 * Студент узнаёт, что ментор вернул его в идущий поток — по его просьбе
 * («принял твою просьбу», признак события `onRequest`) или сам («вернул
 * тебя»). Получатель — сам студент из события. Прогресс — число домена («пройдено из всего»);
 * не прочитался — поля нет, уведомление всё равно уходит. Ссылка в группу
 * читает `GetGroupInviteUcDef` от имени студента: есть — кнопка «Войти в
 * группу», нет или отказ — без неё. Название потока не прочиталось —
 * уведомление уходит без него. Ссылка на экран — «Моя учёба» с записью
 * этого потока, подпись — «🎓 Продолжить учёбу» (что сделать, а не куда).
 */
export const StudentReinstatedNotificationDef = NotificationDef.define({
  name: 'studentReinstated',
  label: 'Возврат в поток',
  description:
    'Студенту сообщают, что ментор вернул его в идущий поток: название потока (не прочиталось — текст без него) и сохранённый прогресс «пройдено N из M шагов» (если прогресс не прочитан — без него); кнопка «Войти в группу» (если школа задала ссылку); ссылка «🎓 Продолжить учёбу» на «Моя учёба» с записью этого потока; у каждой кнопки — строка, что за ней.',
  event: StudentEvents.reinstated,
  recipients: { from: 'payload', fields: ['userId'] },
  reads: [GetStreamUcDef, GetStudentProgressUcDef, GetGroupInviteUcDef],
  data: v.object({
    onRequest: v.optional(
      F.boolean(
        'Ментор принял просьбу человека вернуться — «ментор принял твою просьбу»; нет — «ментор вернул тебя»',
      ),
    ),
    streamTitle: v.optional(StreamTitle),
    progress: v.optional(
      v.pipe(
        v.object({
          completed: count('Пройдено шагов'),
          total: count('Всего шагов'),
        }),
        v.description('Сохранённый прогресс по модулю; нет — не прочитан'),
      ),
    ),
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
  links: () => [{ screen: StudyHubScreenDef, label: '🎓 Продолжить учёбу' }],
  examples: {
    reinstated: {
      label: 'Возвращён в поток',
      description:
        'Ментор вернул студента: прогресс сохранён, ссылка на группу есть — кнопкой.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: ENROLLMENT_REQUEST_EXAMPLE.streamTitle,
        progress: { completed: 7, total: 20 },
        inviteUrl: GROUP_INVITE_EXAMPLE_URL,
      },
    },
    onRequest: {
      label: 'Просьбу приняли',
      description:
        'Ментор принял просьбу человека вернуться: «ментор принял твою просьбу», прогресс и ссылка на группу.',
      payload: { ...EXAMPLE_PAYLOAD, onRequest: true },
      data: {
        onRequest: true,
        streamTitle: ENROLLMENT_REQUEST_EXAMPLE.streamTitle,
        progress: { completed: 7, total: 20 },
        inviteUrl: GROUP_INVITE_EXAMPLE_URL,
      },
    },
    noLink: {
      label: 'Без ссылки на группу',
      description:
        'Ссылки на группу нет: кнопки «Войти в группу» и её строки нет, остаётся «🎓 Продолжить учёбу».',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: ENROLLMENT_REQUEST_EXAMPLE.streamTitle,
        progress: { completed: 7, total: 20 },
      },
    },
    noProgress: {
      label: 'Без прогресса',
      description: 'Прогресс не прочитан: фраза о нём опущена.',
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
        progress: { completed: 7, total: 20 },
        inviteUrl: GROUP_INVITE_EXAMPLE_URL,
      },
    },
    markdown: {
      label: 'Спецсимволы MarkdownV2',
      description:
        'Название потока со спецсимволами MarkdownV2 — проверка экранирования.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: MARKDOWN_STREAM_TITLE,
        progress: { completed: 7, total: 20 },
      },
    },
    noTitle: {
      label: 'Без названия потока',
      description:
        'Название потока не прочиталось (поток недоступен студенту): текст без названия, прогресс сохранён.',
      payload: EXAMPLE_PAYLOAD,
      data: { progress: { completed: 7, total: 20 } },
    },
  },
});
