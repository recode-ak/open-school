import {
  GetGroupRequestLinkUcDef,
  GetStreamUcDef,
  GetStudentProgressUcDef,
  ListGroupExclusionsUcDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { SchoolHubScreenDef } from '../../school/explore-school/school-hub.screen';
import {
  GROUP_INVITE_EXAMPLE_URL,
  GroupInviteUrlField,
} from '../shared/group-invite-data';
import { LONG_STREAM_TITLE, StreamTitle } from '../shared/inactivity-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';
import { MARKDOWN_STREAM_TITLE } from '../shared/stream-topic-data';
import { GROUP_EXCLUDED_TEXTS } from '../shared/student-group-data';

/** Payload примеров: запись-выпускник, которую убрали при пересмотре. */
const EXAMPLE_PAYLOAD = {
  studentId: NOTICE_EXAMPLE_IDS.student,
  userId: NOTICE_EXAMPLE_IDS.user,
  streamId: NOTICE_EXAMPLE_IDS.stream,
};

/** Выпуск примеров: поток и день. */
const EXAMPLE = {
  streamTitle: 'Fullstack JavaScript — осень',
  graduatedDay: '2026-06-02',
} as const;

/**
 * Выпускник, которого организатор убрал при пересмотре выпускников, узнаёт о
 * выводе из группы студентов (SC-11, К-14): группа — для тех, кто учится или
 * собирается учиться дальше; благодарность за окончённый поток (О-3); путь
 * назад — записаться на поток или попроситься обратно по ссылке. Получатели —
 * тот же список, по которому бот исключает (`ListGroupExclusionsUcDef`):
 * основание осталось — сообщения нет; у человека с двумя записями-выпускниками
 * событие на каждую, а вывод и сообщение — одни (П-7, `GroupExclusionsDqs`).
 * Название потока (`getStream`), день выпуска — `completedAt` записи
 * (`getStudentProgress`, по зоне получателя) и ссылку с заявкой
 * (`getGroupRequestLink`) читает получатель; нет названия — без строки о
 * выпуске, нет дня (старая запись) — спасибо без даты, нет ссылки — без
 * строки о просьбе и без кнопки (как `groupOutsiderExcluded`, «Без ссылки»).
 */
export const AlumniGroupExcludedNotificationDef = NotificationDef.define({
  name: 'alumniGroupExcluded',
  label: 'Ты больше не в группе студентов',
  description:
    'Выпускнику, которого организатор убрал при пересмотре и у которого не осталось оснований, сообщают о выводе из группы студентов: группа — для тех, кто учится или собирается учиться дальше; спасибо за окончённый поток; как вернуться — записаться на поток или попроситься обратно кнопкой со ссылкой; кнопка на раздел «Школа».',
  event: StudentEvents.alumniRemoved,
  recipients: {
    from: 'query',
    uc: ListGroupExclusionsUcDef,
    input: { studentId: 'studentId' },
    fields: ['person'],
  },
  reads: [GetStreamUcDef, GetStudentProgressUcDef, GetGroupRequestLinkUcDef],
  data: v.object({
    streamTitle: v.optional(StreamTitle),
    graduatedDay: v.optional(
      v.pipe(
        v.string(),
        v.regex(/^\d{4}-\d{2}-\d{2}$/),
        v.description(
          'День выпуска (момент завершения записи) по зоне получателя, ГГГГ-ММ-ДД; у записи его нет или не прочитан — поля нет',
        ),
      ),
    ),
    requestUrl: v.optional(GroupInviteUrlField),
  }),
  actions: {
    askBack: {
      label: GROUP_EXCLUDED_TEXTS.askBack,
      description:
        'Ссылка школы на группу с заявкой — выведенный просится обратно, организаторы увидят просьбу; адреса нет — кнопки нет.',
      link: 'requestUrl',
    },
  },
  links: () => [SchoolHubScreenDef],
  examples: {
    withLink: {
      label: 'Со ссылкой',
      description:
        'Выпускника убрали при пересмотре: спасибо за поток и день выпуска; ссылка с заявкой — кнопкой «Попроситься обратно».',
      payload: EXAMPLE_PAYLOAD,
      data: { ...EXAMPLE, requestUrl: GROUP_INVITE_EXAMPLE_URL },
    },
    noDate: {
      label: 'Без дня выпуска',
      description:
        'Старая запись без момента выпуска: спасибо за поток без даты — момент «Убрать» за выпуск не выдаём.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: EXAMPLE.streamTitle,
        requestUrl: GROUP_INVITE_EXAMPLE_URL,
      },
    },
    noLink: {
      label: 'Без ссылки',
      description:
        'Ссылки у школы нет: остаётся один путь назад — записаться на поток.',
      payload: EXAMPLE_PAYLOAD,
      data: { ...EXAMPLE },
    },
    long: {
      label: 'Длинное название',
      description:
        'Длинное название потока — проверка лимитов сообщения мессенджера.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        ...EXAMPLE,
        streamTitle: LONG_STREAM_TITLE,
        requestUrl: GROUP_INVITE_EXAMPLE_URL,
      },
    },
    markdown: {
      label: 'Спецсимволы MarkdownV2',
      description:
        'Название потока со спецсимволами MarkdownV2 — проверка экранирования.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        ...EXAMPLE,
        streamTitle: MARKDOWN_STREAM_TITLE,
        requestUrl: GROUP_INVITE_EXAMPLE_URL,
      },
    },
  },
});
