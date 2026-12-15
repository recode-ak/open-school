import { GroupParticipantEvents } from '@o-scl/domain/stream/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { SchoolHubScreenDef } from '../../school/explore-school/school-hub.screen';
import {
  LONG_DECLINE_REASON,
  MARKDOWN_DECLINE_REASON,
} from '../shared/enrollment-request-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';
import {
  GROUP_EXAMPLE_IDS,
  OrganizerNoteField,
} from '../shared/student-group-data';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  participantId: GROUP_EXAMPLE_IDS.participant,
  userId: NOTICE_EXAMPLE_IDS.user,
  note: 'Набор в январе: напиши нам, когда он откроется.',
};

/**
 * Подавший заявку в группу студентов слышит отказ: группа — для студентов
 * потоков, менторов и организаторов; слово организатора — ввод человека, берётся
 * из события как есть (до 500 символов), его нет — уведомление уходит без него.
 * Ссылка ведёт в раздел «Школа»: посмотреть школу можно и без группы.
 */
export const GroupJoinDeclinedNotificationDef = NotificationDef.define({
  name: 'groupJoinDeclined',
  label: 'Заявку в группу не приняли',
  description:
    'Человеку, подавшему заявку в группу студентов, сообщают об отказе: группа — для студентов, менторов и организаторов школы; слово организатора, если оно есть; ссылка на раздел «Школа», где можно посмотреть школу без группы.',
  event: GroupParticipantEvents.joinDeclined,
  recipients: { from: 'payload', fields: ['userId'] },
  reads: [],
  data: v.object({
    note: OrganizerNoteField,
  }),
  links: () => [SchoolHubScreenDef],
  examples: {
    withNote: {
      label: 'Со словом организатора',
      description: 'Организатор отказал и добавил слово.',
      payload: EXAMPLE_PAYLOAD,
      data: { note: 'Набор в январе: напиши нам, когда он откроется.' },
    },
    noNote: {
      label: 'Без слова',
      description: 'Организатор отказал без слова: строки со словом нет.',
      payload: {
        participantId: GROUP_EXAMPLE_IDS.participant,
        userId: NOTICE_EXAMPLE_IDS.user,
      },
      data: {},
    },
    long: {
      label: 'Длинное слово',
      description:
        'Слово предельной длины (500 символов) — проверка лимитов сообщения мессенджера.',
      payload: { ...EXAMPLE_PAYLOAD, note: LONG_DECLINE_REASON },
      data: { note: LONG_DECLINE_REASON },
    },
    markdown: {
      label: 'Спецсимволы MarkdownV2',
      description:
        'Слово со спецсимволами MarkdownV2 — проверка экранирования.',
      payload: { ...EXAMPLE_PAYLOAD, note: MARKDOWN_DECLINE_REASON },
      data: { note: MARKDOWN_DECLINE_REASON },
    },
  },
});
