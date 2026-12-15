import {
  GroupParticipantEvents,
  ListSchoolOrganizersUcDef,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { GroupOutsidersScreenDef } from '../review-outsiders/group-outsiders.screen';
import { LONG_STUDENT_NAME } from '../shared/inactivity-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';
import {
  GROUP_EXAMPLE_IDS,
  GroupMemberName,
  GroupMemberNick,
  LONG_NICK,
  MARKDOWN_NAME,
  MARKDOWN_NICK,
  STUDENT_GROUP_EXAMPLE,
} from '../shared/student-group-data';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  participantId: GROUP_EXAMPLE_IDS.participant,
  userId: NOTICE_EXAMPLE_IDS.user,
};

/**
 * Организаторы школы узнают, что в группу студентов вошёл участник без
 * основания. Событие — участника группы, к потоку не привязано, поэтому
 * получателей выбирает `ListSchoolOrganizersUcDef` без входа; имя и ник — из
 * профиля, заведённого регистрацией гостя. Ссылка ведёт на «Участников без
 * основания»: за одним уведомлением может прийти сразу несколько.
 */
export const StudentGroupOutsiderNotificationDef = NotificationDef.define({
  name: 'studentGroupOutsider',
  label: 'Участник без основания',
  description:
    'Организаторам школы сообщают, что в группу студентов вошёл участник без основания: имя и ник из профиля, либо только факт входа; ссылка на список таких участников.',
  event: GroupParticipantEvents.outsiderJoined,
  recipients: {
    from: 'query',
    uc: ListSchoolOrganizersUcDef,
    input: {},
    fields: ['userId'],
  },
  reads: [GetUsersByIdsUcDef],
  data: v.object({ name: GroupMemberName, nick: GroupMemberNick }),
  links: () => [GroupOutsidersScreenDef],
  examples: {
    outsider: {
      label: 'Участник без основания вошёл',
      description: 'Имя и ник вошедшего взяты из профиля-гостя.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        name: STUDENT_GROUP_EXAMPLE.name,
        nick: STUDENT_GROUP_EXAMPLE.nick,
      },
    },
    noNick: {
      label: 'Без ника',
      description: 'В профиле нет `username` — строки в скобках нет.',
      payload: EXAMPLE_PAYLOAD,
      data: { name: STUDENT_GROUP_EXAMPLE.name },
    },
    noProfile: {
      label: 'Без профиля',
      description: 'Профиля вошедшего нет — сообщение только о факте входа.',
      payload: EXAMPLE_PAYLOAD,
      data: {},
    },
    long: {
      label: 'Длинное имя и ник',
      description:
        'Длинные имя и ник — проверка лимитов сообщения мессенджера.',
      payload: EXAMPLE_PAYLOAD,
      data: { name: LONG_STUDENT_NAME, nick: LONG_NICK },
    },
    markdown: {
      label: 'Спецсимволы MarkdownV2',
      description:
        'Имя и ник со спецсимволами MarkdownV2 — проверка экранирования.',
      payload: EXAMPLE_PAYLOAD,
      data: { name: MARKDOWN_NAME, nick: MARKDOWN_NICK },
    },
  },
});
