import {
  GetGroupRequestLinkUcDef,
  GroupParticipantEvents,
} from '@o-scl/domain/stream/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { SchoolHubScreenDef } from '../../school/explore-school/school-hub.screen';
import {
  LONG_DECLINE_REASON,
  MARKDOWN_DECLINE_REASON,
} from '../shared/enrollment-request-data';
import {
  GROUP_INVITE_EXAMPLE_URL,
  GroupInviteUrlField,
} from '../shared/group-invite-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';
import {
  GROUP_EXAMPLE_IDS,
  GROUP_EXCLUDED_TEXTS,
  OrganizerNoteField,
} from '../shared/student-group-data';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  participantId: GROUP_EXAMPLE_IDS.participant,
  userId: NOTICE_EXAMPLE_IDS.user,
  note: 'Поток закончился в мае: напиши нам, если снова учишься.',
};

/**
 * Исключённый из группы студентов слышит об этом лично и сразу: группа — для
 * студентов потоков, менторов и организаторов школы (правило, не оценка);
 * слово организатора — ввод человека, из события как есть (до 500 символов),
 * нет — уведомление уходит без него; путь назад — записаться на поток или
 * попроситься обратно по ссылке. Ссылку с заявкой читает
 * `GetGroupRequestLinkUcDef` от имени получателя (запись участника у него есть);
 * нет ссылки или чтение отказало — уведомление уходит без неё. Ссылка —
 * кнопка «Попроситься обратно» (действие-ссылка), адреса в тексте нет; кнопка
 * на экран ведёт в раздел «Школа».
 */
export const GroupOutsiderExcludedNotificationDef = NotificationDef.define({
  name: 'groupOutsiderExcluded',
  label: 'Тебя исключили из группы',
  description:
    'Человеку, которого организатор исключил из группы студентов, сообщают: он больше не в группе, группа — для студентов, менторов и организаторов школы; слово организатора, если оно есть; как вернуться — записаться на поток или попроситься обратно кнопкой со ссылкой; кнопка на раздел «Школа».',
  event: GroupParticipantEvents.outsiderExcluded,
  recipients: { from: 'payload', fields: ['userId'] },
  reads: [GetGroupRequestLinkUcDef],
  data: v.object({
    note: OrganizerNoteField,
    requestUrl: v.optional(GroupInviteUrlField),
  }),
  actions: {
    askBack: {
      label: GROUP_EXCLUDED_TEXTS.askBack,
      description:
        'Ссылка школы на группу с заявкой — исключённый просится обратно, организаторы увидят просьбу; адреса нет — кнопки нет.',
      link: 'requestUrl',
    },
  },
  links: () => [SchoolHubScreenDef],
  examples: {
    withNote: {
      label: 'Со словом и ссылкой',
      description:
        'Организатор исключил и добавил слово; школа задала ссылку: она — кнопкой «Попроситься обратно».',
      payload: EXAMPLE_PAYLOAD,
      data: {
        note: 'Поток закончился в мае: напиши нам, если снова учишься.',
        requestUrl: GROUP_INVITE_EXAMPLE_URL,
      },
    },
    noNote: {
      label: 'Без слова',
      description:
        'Организатор исключил без слова: строки со словом нет, ссылка есть.',
      payload: {
        participantId: GROUP_EXAMPLE_IDS.participant,
        userId: NOTICE_EXAMPLE_IDS.user,
      },
      data: { requestUrl: GROUP_INVITE_EXAMPLE_URL },
    },
    noLink: {
      label: 'Без ссылки',
      description:
        'Ссылки у школы нет: остаётся один путь назад — записаться на поток.',
      payload: { ...EXAMPLE_PAYLOAD, note: 'Поток закончился в мае.' },
      data: { note: 'Поток закончился в мае.' },
    },
    long: {
      label: 'Длинное слово',
      description:
        'Слово предельной длины (500 символов) — проверка лимитов сообщения мессенджера.',
      payload: { ...EXAMPLE_PAYLOAD, note: LONG_DECLINE_REASON },
      data: {
        note: LONG_DECLINE_REASON,
        requestUrl: GROUP_INVITE_EXAMPLE_URL,
      },
    },
    markdown: {
      label: 'Спецсимволы MarkdownV2',
      description:
        'Слово со спецсимволами MarkdownV2 — проверка экранирования.',
      payload: { ...EXAMPLE_PAYLOAD, note: MARKDOWN_DECLINE_REASON },
      data: {
        note: MARKDOWN_DECLINE_REASON,
        requestUrl: GROUP_INVITE_EXAMPLE_URL,
      },
    },
  },
});
