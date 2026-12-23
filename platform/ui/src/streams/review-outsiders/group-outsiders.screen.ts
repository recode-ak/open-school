import { ListClosedChannelsUcDef } from '@o-scl/domain/member/contract';
import {
  ExcludeOutsiderUcDef,
  GroupParticipantErrors,
  KeepOutsiderUcDef,
  ListGroupOutsidersUcDef,
} from '@o-scl/domain/stream/contract';
import {
  GetTelegramNicksUcDef,
  GetUsersByIdsUcDef,
} from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { LONG_STUDENT_NAME } from '../shared/inactivity-data';
import {
  GROUP_EXAMPLE_AT,
  GROUP_EXAMPLE_IDS,
  GROUP_OUTSIDER_CONFIRM,
  GROUP_OUTSIDER_NOTES,
  GroupOutsiderRow,
  LONG_NICK,
  STUDENT_GROUP_EXAMPLE,
} from '../shared/student-group-data';

/** Подпись второй кнопки строки: имя — один раз, на «Исключить». */
const KEEP_LABEL = '✅ Оставить';

const FIRST_ROW = {
  participantId: GROUP_EXAMPLE_IDS.participant,
  label: `🚪 Исключить: ${STUDENT_GROUP_EXAMPLE.name}`,
  name: STUDENT_GROUP_EXAMPLE.name,
  nick: STUDENT_GROUP_EXAMPLE.nick,
  since: GROUP_EXAMPLE_AT.first,
  directClosed: false,
  keepLabel: KEEP_LABEL,
} as const;

const SECOND_ROW = {
  participantId: GROUP_EXAMPLE_IDS.second,
  label: '🚪 Исключить: Иван Петров',
  name: 'Иван Петров',
  since: GROUP_EXAMPLE_AT.second,
  directClosed: false,
  keepLabel: KEEP_LABEL,
} as const;

/** Имя участника в заметке после решения. */
const NoteName = v.object({
  name: v.pipe(
    v.string(),
    v.description('Имя участника из строки списка; профиля нет — «без имени»'),
  ),
});

/**
 * «Участники без основания»: организатор видит вошедших в группу студентов без
 * основания и решает по каждому — исключить или оставить. Строки — из
 * `ListGroupOutsidersUcDef` в порядке домена (давние первыми), имя — из
 * `GetUsersByIdsUcDef`, ник — из `GetTelegramNicksUcDef`, пометка о закрытом
 * личном чате — из `ListClosedChannelsUcDef`; основание пересчитывает домен,
 * экран его не выводит.
 * «Исключить» и «Оставить» — действия строки одного списка с подтверждением:
 * пара у строки человека (D-UI-177), имя — на «Исключить». После решения
 * список перечитывается, заметка говорит, что сделано и с кем, отказ «решать
 * уже не нужно» — своя заметка на код (D-UI-175).
 */
export const GroupOutsidersScreenDef = ScreenDef.define({
  name: 'groupOutsiders',
  label: 'Участники без основания',
  description:
    'Вошедшие в группу студентов без основания: имя, ник и момент входа, у кого личный чат с ботом закрыт — пометка ✉️; у каждого человека «Исключить» и «Оставить» с подтверждением. Оставленного больше не спрашивают, пока он не выйдет из группы. Отказ чтения ника — строки как без ника, отказ чтения закрытых чатов — без пометок.',
  hint: 'Реши, кого исключить из группы, а кого оставить',
  params: v.strictObject({}),
  reads: [
    ListGroupOutsidersUcDef,
    GetUsersByIdsUcDef,
    GetTelegramNicksUcDef,
    ListClosedChannelsUcDef,
  ],
  data: v.object({
    outsiders: v.pipe(
      v.array(GroupOutsiderRow),
      v.description('Участники без основания в порядке показа'),
    ),
  }),
  actions: {
    exclude: {
      label: '🚪 Исключить',
      description:
        'Исключает выбранного участника из группы студентов; бот пишет ему причину и как вернуться.',
      hint: 'Вывести из группы — бот напишет ему почему',
      uc: ExcludeOutsiderUcDef,
      input: v.object({ participantId: F.uuid('участника группы') }),
      row: { list: 'outsiders', key: 'participantId', label: 'label' },
      confirm: GROUP_OUTSIDER_CONFIRM.exclude,
    },
    keep: {
      label: '✅ Оставить',
      description:
        'Оставляет выбранного участника в группе студентов: решение организатора — его основание, больше о нём не спрашивают.',
      hint: 'Оставить человека в группе студентов',
      uc: KeepOutsiderUcDef,
      input: v.object({ participantId: F.uuid('участника группы') }),
      row: { list: 'outsiders', key: 'participantId', label: 'keepLabel' },
      confirm: GROUP_OUTSIDER_CONFIRM.keep,
    },
  },
  notes: {
    excluded: {
      label: GROUP_OUTSIDER_NOTES.excluded,
      description:
        'После «Исключить»: человек выведен из группы, список перечитан.',
      data: NoteName,
    },
    kept: {
      label: GROUP_OUTSIDER_NOTES.kept,
      description:
        'После «Оставить»: решение организатора — основание человека, список перечитан.',
      data: NoteName,
    },
    notOutsider: {
      label: GROUP_OUTSIDER_NOTES.notOutsider,
      description:
        'Отказ «уже не в списке» (`NOT_OUTSIDER`): решил другой организатор, человек вышел из группы или получил основание; список перечитан.',
      data: NoteName,
    },
    hasBasis: {
      label: GROUP_OUTSIDER_NOTES.hasBasis,
      description:
        'Отказ «появилось основание» (`HAS_BASIS`): человек теперь учится или работает в школе; список перечитан.',
      data: NoteName,
    },
    notFound: {
      label: GROUP_OUTSIDER_NOTES.notFound,
      description:
        'Отказ «участника нет» (`NOT_FOUND`): записи участника группы нет; список перечитан.',
      data: NoteName,
    },
  },
  catches: [
    GroupParticipantErrors.NOT_FOUND,
    GroupParticipantErrors.NOT_OUTSIDER,
    GroupParticipantErrors.HAS_BASIS,
  ],
  examples: {
    list: {
      label: 'Два участника',
      description:
        'Вошедшие без основания, давний первым: у каждого «Исключить» и «Оставить».',
      params: {},
      data: { outsiders: [FIRST_ROW, SECOND_ROW] },
    },
    empty: {
      label: 'Список пуст',
      description: 'Участников без основания нет: действий нет.',
      params: {},
      data: { outsiders: [] },
    },
    closedChat: {
      label: 'Личный чат закрыт',
      description:
        'У первого участника личный чат с ботом закрыт: у его строки пометка ✉️ — бот ему не напишет, второй — без пометки.',
      params: {},
      data: {
        outsiders: [{ ...FIRST_ROW, directClosed: true }, SECOND_ROW],
      },
    },
    long: {
      label: 'Длинное имя и ник',
      description:
        'Длинные имя и ник участника — подписи строки обрезаны до предела кнопки.',
      params: {},
      data: {
        outsiders: [
          {
            participantId: GROUP_EXAMPLE_IDS.participant,
            label: '🚪 Исключить: Абдуллаева-Кенжебаева Айгерим …',
            name: LONG_STUDENT_NAME,
            nick: LONG_NICK,
            since: GROUP_EXAMPLE_AT.first,
            directClosed: false,
            keepLabel: KEEP_LABEL,
          },
        ],
      },
    },
  },
});
