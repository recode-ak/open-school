import { ListCoursesUcDef } from '@o-scl/domain/course/contract';
import {
  GetUserStudyUcDef,
  ListStreamsUcDef,
} from '@o-scl/domain/stream/contract';
import {
  GetUsersByIdsUcDef,
  RenameUserUcDef,
  USER_NAME_DEFAULT,
} from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { StudentCardScreenDef } from '../../streams/view-stream-students/student-card.screen';
import { TimeZoneScreenDef } from '../edit-profile/time-zone.screen';
import { SilentKindsVo } from '../shared/achievement-data';
import { ParticipationVo } from '../shared/participation-data';
import { COMMUNITY_LINK_LABEL, PersonVo } from '../shared/person-data';
import { ProfileAuthoringScreenDef } from '../shared/profile-authoring.screen';
import { ProfileMentoringScreenDef } from '../shared/profile-mentoring.screen';

const MARINA = 'c0a1b2c3-1111-4a5b-8c6d-7e8f90a1b301';
const ASKAR = 'c0a1b2c3-2222-4a5b-8c6d-7e8f90a1b302';
const NEWBIE = 'c0a1b2c3-3333-4a5b-8c6d-7e8f90a1b303';

/** Регистрация человека примеров: 03.03.2026 14:00 по Уральску (UTC+5). */
const REGISTERED = Date.UTC(2026, 2, 3, 9);

/** Группа сообщества школы в примерах. */
const COMMUNITY = 'https://t.me/+communityInvite';

/** Название школы в примерах. */
const SCHOOL = 'U7 School';

/** Карточка Марины: учится, ведёт поток, получила отзывы. */
const MARINA_CARD = {
  person: {
    uuid: MARINA,
    name: 'Марина Иванова',
    nick: 'marina_u7',
    nameSource: 'given',
  },
  createdAt: REGISTERED,
  owner: true,
  participation: { student: 2, mentor: 1 },
  communityUrl: COMMUNITY,
  schoolName: SCHOOL,
} as const;

/** Карточка Аскара: ника нет, поток прошёл, писал курсы. */
const ASKAR_CARD = {
  person: { uuid: ASKAR, name: 'Аскар Нурланов' },
  createdAt: REGISTERED,
  owner: false,
  participation: { student: 1, author: { courses: 2 } },
  communityUrl: COMMUNITY,
  schoolName: SCHOOL,
} as const;

/**
 * Данные не зависят от `owner`: от него только пометка и действия владельца,
 * поэтому строки свои и чужие одинаковы по построению.
 */
export const ProfileScreenDef = ScreenDef.define({
  name: 'profile',
  label: '👤 Профиль',
  description:
    'Карточка человека: имя (временное — «Без имени», как есть), ник-ссылка, дата регистрации, название школы, сводка участия — сколько потоков учился, сколько вёл, сколько курсов написал (только то, что есть). Владелец (без userId или со своим) видит «Имя» и «Часовой пояс»; чужой — без ника, подсказку со ссылкой на группу сообщества. Кнопки окон «Студенчество», «Менторство» и «Авторство» — у всех, по участию. Чтения потоков, «веду потоки», курсов декоративны: отказ скрывает свою строку, а о чём промолчал сервис потоков, сказано строкой «данные не получены» без кнопки окна; человека нет или его чтение отказало — отказ экрана.',
  hint: 'Кто этот человек и как с ним связаться',
  params: v.strictObject({
    userId: v.optional(F.uuid('человека, чей профиль открыт; нет — свой')),
  }),
  reads: [
    GetUsersByIdsUcDef,
    GetUserStudyUcDef,
    ListStreamsUcDef,
    ListCoursesUcDef,
  ],
  data: v.object({
    person: PersonVo,
    createdAt: F.timestamp('регистрации человека'),
    owner: v.pipe(
      v.boolean(),
      v.description('Профиль свой: смотрит сам человек'),
    ),
    participation: ParticipationVo,
    silentKinds: SilentKindsVo,
    communityUrl: v.pipe(
      v.string(),
      v.description('Ссылка на группу сообщества школы — связь без ника'),
    ),
    schoolName: v.pipe(v.string(), v.description('Название школы')),
  }),
  actions: {
    rename: {
      label: '✏️ Имя',
      description:
        'Владелец задаёт своё имя — `renameUser`; непригодное имя получает замечание у поля, пригодное ведёт выходом «Имя сохранено» обратно в карточку.',
      hint: 'Впиши имя, под которым тебя узнают ментор и одногруппники',
      uc: RenameUserUcDef,
      fields: [
        {
          name: 'name',
          meaning: {
            hint: 'Напиши своё настоящее имя — по нему ментор и одногруппники поймут, с кем учатся и общаются.\n\nНе пиши крутое, но бессмысленное «fxgpp», «1_c00l», «🥰». Лучше простое и честное «Мария».',
          },
        },
      ],
    },
    timeZone: {
      label: '🕐 Часовой пояс',
      description:
        'Владелец открывает экран своего часового пояса: выбор города и зона текстом.',
      hint: 'Настрой, по какому времени показывать тебе даты',
      to: (): readonly AnyScreenDef[] => [TimeZoneScreenDef],
    },
    community: {
      label: COMMUNITY_LINK_LABEL,
      description:
        'Ссылка на группу сообщества школы: связь с человеком без ника в Telegram; у владельца и у человека с ником кнопки нет.',
      link: 'communityUrl',
    },
    study: {
      label: '🎓 Студенчество',
      description:
        'Карточка студента по человеку: потоки, где он учился, по одной карточке с итогами учёбы, прогрессом и временем. Видно всем, если человек учился.',
      hint: 'Где и как человек учился',
      to: (): readonly AnyScreenDef[] => [StudentCardScreenDef],
    },
    mentoring: {
      label: '🧭 Менторство',
      description:
        'Окно «Менторство»: по карточке на поток, который вёл человек, — даты, студенты и их исходы. Видно всем, если человек вёл потоки.',
      hint: 'Какие потоки вёл человек',
      to: (): readonly AnyScreenDef[] => [ProfileMentoringScreenDef],
    },
    authoring: {
      label: '✍️ Авторство',
      description:
        'Окно «Авторство»: по карточке на курс человека. Видно всем, если он написал курсы.',
      hint: 'Что написал человек',
      to: (): readonly AnyScreenDef[] => [ProfileAuthoringScreenDef],
    },
  },
  exits: {
    renamed: {
      label: '✅ Имя сохранено',
      description: 'Теперь другие видят тебя под этим именем.',
    },
  },
  examples: {
    own: {
      label: 'Свой профиль',
      description: 'Владелец: «Имя» и «Часовой пояс».',
      params: {},
      data: MARINA_CARD,
    },
    ownTemporary: {
      label: 'Свой, имя временное',
      description:
        'Имя ещё не указано: «Без имени», ник — строкой; участия нет.',
      params: {},
      data: {
        person: {
          uuid: NEWBIE,
          name: USER_NAME_DEFAULT,
          nick: 'newbie_42',
          nameSource: 'default',
        },
        createdAt: REGISTERED,
        owner: true,
        participation: {},
        communityUrl: COMMUNITY,
        schoolName: SCHOOL,
      },
    },
    other: {
      label: 'Чужой профиль',
      description: 'Чужой с ником: ник-ссылка.',
      params: { userId: MARINA },
      data: { ...MARINA_CARD, owner: false },
    },
    otherNoNick: {
      label: 'Чужой без ника',
      description:
        'Ника нет: подсказка, как связаться, и кнопка группы сообщества.',
      params: { userId: ASKAR },
      data: ASKAR_CARD,
    },
    newcomer: {
      label: 'Новичок',
      description: 'Участия нет — сводки нет.',
      params: { userId: NEWBIE },
      data: {
        person: { uuid: NEWBIE, name: 'Дина Серикова', nick: 'dina_s' },
        createdAt: REGISTERED,
        owner: false,
        participation: {},
        communityUrl: COMMUNITY,
        schoolName: SCHOOL,
      },
    },
    streamsSilent: {
      label: 'Сервис потоков молчит',
      description:
        'Учился ли и вёл ли потоки, неизвестно: строки «данные не получены», кнопок этих окон нет; курсы — на месте.',
      params: { userId: ASKAR },
      data: {
        ...ASKAR_CARD,
        participation: { author: { courses: 2 } },
        silentKinds: ['student', 'mentor'],
      },
    },
    everything: {
      label: 'Учился, вёл и писал',
      description:
        'Сводка участия целиком: потоки студента, потоки ментора и курсы автора — числа со склонением.',
      params: { userId: MARINA },
      data: {
        ...MARINA_CARD,
        owner: false,
        participation: {
          student: 5,
          mentor: 3,
          author: { courses: 1 },
        },
      },
    },
  },
});
