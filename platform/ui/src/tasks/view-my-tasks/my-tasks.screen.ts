import { GetCourseUcDef } from '@o-scl/domain/course/contract';
import {
  AbandonUcDef,
  GetRespondentViewUcDef,
  QuestionnaireErrors,
} from '@o-scl/domain/questionnaire/contract';
import {
  ApproveJoinRequestUcDef,
  DeclineJoinRequestUcDef,
  ExcludeOutsiderUcDef,
  GetGroupJoinRequestUcDef,
  GetGroupOutsiderUcDef,
  GroupParticipantErrors,
  KeepOutsiderUcDef,
} from '@o-scl/domain/stream/contract';
import { ListMyTasksUcDef } from '@o-scl/domain/task/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, fieldSkip, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { PersonVo } from '../../profile/shared/person-data';
import { ProfileScreenDef } from '../../profile/view-profile/profile.screen';
import { QuestionnaireScreenDef } from '../../questionnaire/fill-questionnaire/questionnaire.screen';
import { QUESTIONNAIRE_ABANDON_CONFIRM } from '../../questionnaire/shared/questionnaire-data';
import { LONG_STUDENT_NAME } from '../../streams/shared/inactivity-data';
import {
  GROUP_DECLINE_NOTE,
  GROUP_DECLINE_SKIP,
  GROUP_EXAMPLE_AT,
  GROUP_EXAMPLE_IDS,
  GROUP_EXCLUDE_NOTE,
  GROUP_EXCLUDE_SKIP,
  GROUP_OUTSIDER_CONFIRM,
  LONG_NICK,
} from '../../streams/shared/student-group-data';

/** Целое от нуля. */
const count = (about: string) =>
  v.pipe(v.number(), v.integer(), v.minValue(0), v.description(about));

/** Сколько календарных дней дело ждёт: по зоне места, с начала дела (не прочитано — от открытия задачи). */
const WaitingDays = count(
  'Календарных дней ожидания по зоне места: от подачи заявки или входа участника, не прочитано — от открытия задачи',
);

/** Карточка заявки в группу студентов. */
const GroupJoinRequestCard = v.object({
  kind: v.literal('groupJoinRequest'),
  participantId: F.uuid('участника группы — адрес решения'),
  userId: F.uuid('подавшего заявку'),
  person: v.pipe(
    v.optional(PersonVo),
    v.description(
      'Подавший заявку; профиля нет или чтение отказало — поля нет',
    ),
  ),
  requestedAt: v.pipe(
    v.optional(F.timestamp('подачи заявки')),
    v.description('Момент подачи; заявка не прочитана — поля нет'),
  ),
  waitingDays: WaitingDays,
  directClosed: v.pipe(
    v.boolean(),
    v.description(
      'Личный чат подавшего с ботом закрыт — бот не сможет ему написать; профиля нет или чтение отказало — false',
    ),
  ),
});

/** Карточка участника группы студентов без основания. */
const GroupOutsiderCard = v.object({
  kind: v.literal('groupOutsider'),
  participantId: F.uuid('участника группы — адрес решения'),
  userId: F.uuid('участника без основания'),
  person: v.pipe(
    v.optional(PersonVo),
    v.description(
      'Участник без основания; профиля нет или чтение отказало — поля нет',
    ),
  ),
  since: v.pipe(
    v.optional(F.timestamp('входа в группу без основания')),
    v.description('Момент входа; участник не прочитан — поля нет'),
  ),
  waitingDays: WaitingDays,
  directClosed: v.pipe(
    v.boolean(),
    v.description(
      'Личный чат участника с ботом закрыт — бот не сможет ему написать; профиля нет или чтение отказало — false',
    ),
  ),
});

/**
 * Карточка начатой анкеты: дело респондента — завершить её. «Ждёт N дн.» нет:
 * дело своё, а не чужое решение; решить, садиться ли сейчас, помогает число
 * оставшихся вопросов.
 */
const QuestionnaireCompleteCard = v.object({
  kind: v.literal('questionnaireComplete'),
  questionnaireId: F.uuid('анкеты — адрес «Продолжить» и «Прервать»'),
  course: v.pipe(
    v.optional(v.string()),
    v.description(
      'Название курса анкеты; курса нет в деле или чтение отказало — поля нет',
    ),
  ),
  remaining: count('Сколько вопросов анкеты осталось, считая текущий'),
  total: count('Сколько вопросов на маршруте анкеты'),
});

/**
 * Виды дел, решённых с карточки: вид адреса строки итога. Имена — как у
 * карточек (`kind` в `data.card`); новый вид — своё имя здесь и своя ветка
 * `decided`.
 */
const DecidedKind = v.pipe(
  v.picklist(['groupJoinRequest', 'groupOutsider']),
  v.description(
    'Вид дела, решённого последним нажатием: заявка в группу студентов или участник без основания',
  ),
);

/** Строка итога решения заявки в группу. */
const GroupJoinRequestDecided = v.object({
  kind: v.literal('groupJoinRequest'),
  outcome: v.pipe(
    v.picklist(['approved', 'declined']),
    v.description('Чем решена заявка: принята или отклонена'),
  ),
  person: v.pipe(
    v.optional(PersonVo),
    v.description('Подавший решённую заявку; профиля нет — поля нет'),
  ),
  already: v.pipe(
    v.boolean(),
    v.description('Дело уже решил кто-то другой, а не это нажатие'),
  ),
});

/** Строка итога решения об участнике без основания. */
const GroupOutsiderDecided = v.object({
  kind: v.literal('groupOutsider'),
  outcome: v.pipe(
    v.picklist(['excluded', 'kept', 'gone']),
    v.description(
      'Чем решено: исключён, оставлен или уже не ждёт решения — вышел из группы или получил основание (только «уже решено»)',
    ),
  ),
  person: v.pipe(
    v.optional(PersonVo),
    v.description('Участник решённого дела; профиля нет — поля нет'),
  ),
  already: v.pipe(
    v.boolean(),
    v.description('Дело уже решил кто-то другой, а не это нажатие'),
  ),
});

/** Карточка дела, которое UI не умеет показать: вид не знаком или `refs` не по схеме. */
const OtherCard = v.object({
  kind: v.literal('other'),
  waitingDays: WaitingDays,
});

/** Подавшие и участники примеров: подаёт Алия, следом ждёт Бауыржан. */
const EXAMPLE_PARTICIPANTS = {
  first: GROUP_EXAMPLE_IDS.participant,
  second: GROUP_EXAMPLE_IDS.second,
} as const;
const ALIYA = {
  uuid: '00000000-0000-4000-8000-0000000a0101',
  name: 'Алия Студентова',
  nick: 'aliya_s',
  nameSource: 'given',
} as const;
const BAUYRZHAN = {
  uuid: '00000000-0000-4000-8000-0000000a0102',
  name: 'Бауыржан Ахметов',
  nick: 'baur_a',
  nameSource: 'given',
} as const;

/** Анкета примеров: курс «JavaScript с нуля», осталось 3 вопроса из 10. */
const QUESTIONNAIRE_CARD = {
  kind: 'questionnaireComplete',
  questionnaireId: '00000000-0000-4000-8000-0000000e0001',
  course: 'JavaScript с нуля',
  remaining: 3,
  total: 10,
} as const;

/**
 * Худший случай длины названия курса: предел названия домен не задаёт,
 * поэтому представление обязано уложить текст в лимит сообщения (CH-01).
 */
const LONG_COURSE_TITLE =
  'Fullstack JavaScript с нуля до первой работы: вёрстка, браузер, Node.js, базы данных, тестирование и командная разработка с ментором';

/** Подача заявки примеров: 08.12.2026 09:35 UTC — 14:35 по Уральску. */
const REQUESTED_AT = Date.UTC(2026, 11, 8, 9, 35);

/** Карточка заявки Алии примеров: ждёт 3 дня, имя и ник есть. */
const ALIYA_CARD = {
  kind: 'groupJoinRequest',
  participantId: EXAMPLE_PARTICIPANTS.first,
  userId: ALIYA.uuid,
  person: ALIYA,
  requestedAt: REQUESTED_AT,
  waitingDays: 3,
  directClosed: false,
} as const;

/** Адрес строки итога примеров: решена заявка Алии. */
const DECIDED_ALIYA = {
  decidedKind: 'groupJoinRequest',
  decidedKey: EXAMPLE_PARTICIPANTS.first,
} as const;

/** Карточка заявки Бауыржана примеров: следующая после решённой. */
const BAUYRZHAN_CARD = {
  kind: 'groupJoinRequest',
  participantId: EXAMPLE_PARTICIPANTS.second,
  userId: BAUYRZHAN.uuid,
  person: BAUYRZHAN,
  requestedAt: REQUESTED_AT,
  waitingDays: 3,
  directClosed: false,
} as const;

/** Участник без основания примеров: Дамир вошёл 02.12.2026 09:35 UTC. */
const DAMIR = {
  uuid: '00000000-0000-4000-8000-0000000a0104',
  name: 'Дамир Серикбаев',
  nick: 'damir_s',
  nameSource: 'given',
} as const;
const DAMIR_PARTICIPANT = '00000000-0000-4000-8000-0000000f0004';

/** Карточка участника Дамира примеров: в группе 9 дней, имя и ник есть. */
const DAMIR_CARD = {
  kind: 'groupOutsider',
  participantId: DAMIR_PARTICIPANT,
  userId: DAMIR.uuid,
  person: DAMIR,
  since: GROUP_EXAMPLE_AT.first,
  waitingDays: 9,
  directClosed: false,
} as const;

/** Адрес строки итога примеров: решено дело участника Дамира. */
const DECIDED_DAMIR = {
  decidedKind: 'groupOutsider',
  decidedKey: DAMIR_PARTICIPANT,
} as const;

/**
 * «Мои задачи»: дела, которые ждут вызывающего, — по одной карточке,
 * давние первыми. Задачи и страницу отдаёт `ListMyTasksUcDef`; карточку вида
 * дочитывает код экрана у владельца дела: заявка в группу —
 * `GetGroupJoinRequestUcDef`, участник без основания — `GetGroupOutsiderUcDef`,
 * имя и ник — `GetUsersByIdsUcDef`, начатая анкета — `GetRespondentViewUcDef`
 * и курс `GetCourseUcDef`. Решение — UC потоков; право и статус проверяет
 * домен потоков, гонку организаторов ловят `catches` — экран перечитывается
 * с признаком «уже решено». Анкету продолжают на её экране (переход без UC)
 * или прерывают `AbandonUcDef`; дело, чья анкета уже не в работе, экран не
 * показывает и не считает, строки итога у анкеты нет. Строка
 * итога прошлого нажатия приходит параметрами адреса — вид и ключ дела — и
 * сверяется чтением у владельца по виду; задачу решённого дела экран не
 * показывает и не считает, даже если реакция её ещё не закрыла. Параметры
 * адреса недоверены.
 */
export const MyTasksScreenDef = ScreenDef.define({
  name: 'myTasks',
  label: '📋 Мои задачи',
  description:
    'Дела, которые ждут меня, по одному: «k из N», карточка дела и кнопки решения. Карточка начинается видом дела и пояснением: что за дело и чего от меня ждут. Заявка в группу студентов — кто подал (имя и ник-ссылка) и сколько ждёт, «Принять заявку», «Отклонить заявку» (шаг необязательного слова организатора вместо подтверждения), строка о закрытом личном чате, если бот не сможет написать подавшему, и «Профиль» подавшего. Участник группы студентов без основания — кто вошёл (имя и ник-ссылка) и сколько ждёт — с момента входа, «Исключить» (шаг необязательного слова организатора вместо подтверждения), «Оставить» с подтверждением, строка о закрытом личном чате, если бот не сможет написать участнику, и «Профиль» участника. Начатая анкета — курс, сколько вопросов осталось и что желание пройти курс пока не записано, пока анкета не завершена; «Продолжить анкету» открывает её на текущем вопросе, «Прервать анкету» — с подтверждением, как в самой анкете, без строки итога; дело, чья анкета уже завершена или прервана, не показывается и не считается. После решения на месте карточки — следующая со строкой итога. Дел нет — «Ничего не ждёт»; дело незнакомого вида — карточка без кнопок «реши по сообщению-уведомлению».',
  hint: 'Дела, которые ждут тебя',
  params: v.strictObject({
    page: v.optional(
      v.pipe(
        v.number(),
        v.integer(),
        v.minValue(0),
        v.description('Номер карточки с нуля; нет — первая'),
      ),
    ),
    decidedKind: v.optional(DecidedKind),
    decidedKey: v.optional(
      F.uuid(
        'дела, решённого последним нажатием, у владельца: у заявки в группу и участника без основания — участник группы; без вида строки итога нет',
      ),
    ),
    alreadyDecided: v.optional(
      v.pipe(
        v.boolean(),
        v.description(
          'Решение отказало: дело уже решил кто-то другой; нет — решено этим нажатием',
        ),
      ),
    ),
  }),
  reads: [
    ListMyTasksUcDef,
    GetGroupJoinRequestUcDef,
    GetGroupOutsiderUcDef,
    GetUsersByIdsUcDef,
    GetRespondentViewUcDef,
    GetCourseUcDef,
  ],
  data: v.object({
    total: count('Сколько дел ждёт меня'),
    page: count('Фактический номер карточки с нуля; дел нет — 0'),
    card: v.pipe(
      v.optional(
        v.variant('kind', [
          GroupJoinRequestCard,
          GroupOutsiderCard,
          QuestionnaireCompleteCard,
          OtherCard,
        ]),
      ),
      v.description('Карточка дела страницы; дел нет — поля нет'),
    ),
    decided: v.pipe(
      v.optional(
        v.variant('kind', [GroupJoinRequestDecided, GroupOutsiderDecided]),
      ),
      v.description(
        'Строка итога прошлого нажатия по виду дела: по статусу у владельца; дело ждёт или не прочитано — поля нет',
      ),
    ),
  }),
  actions: {
    approve: {
      label: '✅ Принять заявку',
      description:
        'Принимает заявку карточки: человека пускают в группу студентов; на месте карточки — следующая со строкой итога.',
      hint: 'Пустить в группу студентов школы',
      uc: ApproveJoinRequestUcDef,
    },
    decline: {
      label: '❌ Отклонить заявку',
      description: `Отклоняет заявку карточки: человека в группу не пускают, бот пишет ему причину и слово организатора, если оно есть; подтверждение — шаг слова, кнопка «${GROUP_DECLINE_SKIP}» пропускает слово и отклоняет; на месте карточки — следующая со строкой итога.`,
      hint: 'Отказать — бот напишет ему причину',
      uc: DeclineJoinRequestUcDef,
      fields: [
        {
          name: 'note',
          meaning: GROUP_DECLINE_NOTE,
          show: [fieldSkip(GROUP_DECLINE_SKIP)],
        },
      ],
    },
    exclude: {
      label: '🚪 Исключить',
      description: `Исключает участника карточки из группы студентов: бот пишет ему причину и слово организатора, если оно есть; подтверждение — шаг слова, кнопка «${GROUP_EXCLUDE_SKIP}» пропускает слово и исключает; на месте карточки — следующая со строкой итога.`,
      hint: 'Вывести из группы — бот напишет ему почему',
      uc: ExcludeOutsiderUcDef,
      fields: [
        {
          name: 'note',
          meaning: GROUP_EXCLUDE_NOTE,
          show: [fieldSkip(GROUP_EXCLUDE_SKIP)],
        },
      ],
    },
    keep: {
      label: '✅ Оставить',
      description:
        'Оставляет участника карточки в группе студентов; на месте карточки — следующая со строкой итога.',
      hint: 'Оставить человека в группе студентов',
      uc: KeepOutsiderUcDef,
      confirm: GROUP_OUTSIDER_CONFIRM.keep,
    },
    continueQuestionnaire: {
      label: '▶️ Продолжить анкету',
      description:
        'Открывает анкету карточки на текущем вопросе с прежними ответами.',
      hint: 'Заверши анкету — и желание будет записано',
      to: (): readonly AnyScreenDef[] => [QuestionnaireScreenDef],
    },
    abandonQuestionnaire: {
      label: '⏹ Прервать анкету',
      description:
        'Прерывает анкету карточки: желание пройти курс не будет записано; подтверждение — как в самой анкете; на месте карточки — следующая, строки итога нет.',
      hint: 'Прервать анкету: желание не будет записано',
      uc: AbandonUcDef,
      confirm: QUESTIONNAIRE_ABANDON_CONFIRM,
    },
    profile: {
      label: '👤 Профиль',
      description:
        'Профиль человека карточки — подавшего заявку или участника без основания: имя, достижения, связь с ним; виден, когда профиль прочитан.',
      hint: 'Посмотреть профиль',
      to: (): readonly AnyScreenDef[] => [ProfileScreenDef],
    },
    prev: {
      label: '◀️ Пред.',
      description: 'Предыдущее дело — то, что ждёт дольше.',
      hint: 'Вернуться к предыдущему делу',
      to: (): readonly AnyScreenDef[] => [MyTasksScreenDef],
    },
    next: {
      label: 'След. ▶️',
      description: 'Следующее дело — то, что ждёт меньше.',
      hint: 'Показать следующее дело',
      to: (): readonly AnyScreenDef[] => [MyTasksScreenDef],
    },
    mainMenu: {
      label: '↩️ Главное меню',
      description: 'Возврат в главное меню.',
      back: true,
    },
  },
  primary: 'approve',
  catches: [
    GroupParticipantErrors.REQUEST_NOT_PENDING,
    GroupParticipantErrors.NOT_FOUND,
    GroupParticipantErrors.NOT_OUTSIDER,
    GroupParticipantErrors.HAS_BASIS,
    QuestionnaireErrors.NOT_ACTIVE,
  ],
  exits: {
    mainMenu: {
      label: 'В главное меню',
      description: 'Открываю главное меню.',
      note: false,
    },
  },
  examples: {
    request: {
      label: 'Заявка в группу',
      description:
        'Второе из трёх дел — заявка с именем и ником, ждёт 3 дня: кнопки решения, «Профиль» и «След.».',
      params: {},
      data: { total: 3, page: 1, card: ALIYA_CARD },
    },
    noNick: {
      label: 'Без ника',
      description: 'У подавшего нет ника: имя без скобок.',
      params: {},
      data: {
        total: 3,
        page: 1,
        card: {
          ...ALIYA_CARD,
          person: {
            uuid: ALIYA.uuid,
            name: ALIYA.name,
            nameSource: 'given',
          },
        },
      },
    },
    noProfile: {
      label: 'Без профиля',
      description: 'Профиль подавшего не прочитан: «Без имени», «Профиля» нет.',
      params: {},
      data: {
        total: 3,
        page: 1,
        card: {
          kind: 'groupJoinRequest',
          participantId: EXAMPLE_PARTICIPANTS.first,
          userId: ALIYA.uuid,
          requestedAt: REQUESTED_AT,
          waitingDays: 3,
          directClosed: false,
        },
      },
    },
    closedChat: {
      label: 'Личный чат закрыт',
      description:
        'Подавший закрыл личный чат с ботом: в карточке строка «Написать ему бот не сможет», ник — чтобы написать самому.',
      params: {},
      data: {
        total: 3,
        page: 1,
        card: { ...ALIYA_CARD, directClosed: true },
      },
    },
    today: {
      label: 'Ждёт с сегодня',
      description: 'Заявка подана сегодня: «Ждёт с сегодня.»',
      params: {},
      data: { total: 3, page: 1, card: { ...ALIYA_CARD, waitingDays: 0 } },
    },
    noMoment: {
      label: 'Подача не прочитана',
      description:
        'Заявка не прочитана: дни — от открытия задачи, без «— с …».',
      params: {},
      data: {
        total: 3,
        page: 1,
        card: {
          kind: 'groupJoinRequest',
          participantId: EXAMPLE_PARTICIPANTS.first,
          userId: ALIYA.uuid,
          person: ALIYA,
          waitingDays: 3,
          directClosed: false,
        },
      },
    },
    approvedNext: {
      label: 'Принято, следующее',
      description:
        'Заявку Алии приняли этим нажатием: строка итога над следующей карточкой — последней из двух.',
      params: { page: 1, ...DECIDED_ALIYA },
      data: {
        total: 2,
        page: 1,
        card: BAUYRZHAN_CARD,
        decided: {
          kind: 'groupJoinRequest',
          outcome: 'approved',
          person: ALIYA,
          already: false,
        },
      },
    },
    declinedLast: {
      label: 'Отклонено, дел больше нет',
      description:
        'Последнюю заявку отклонили этим нажатием: строка итога над пустым списком.',
      params: DECIDED_ALIYA,
      data: {
        total: 0,
        page: 0,
        decided: {
          kind: 'groupJoinRequest',
          outcome: 'declined',
          person: ALIYA,
          already: false,
        },
      },
    },
    already: {
      label: 'Уже решено',
      description:
        'Заявку раньше решил другой организатор: «Это дело уже решено» над следующей карточкой.',
      params: { ...DECIDED_ALIYA, alreadyDecided: true },
      data: {
        total: 1,
        page: 0,
        card: BAUYRZHAN_CARD,
        decided: {
          kind: 'groupJoinRequest',
          outcome: 'approved',
          person: ALIYA,
          already: true,
        },
      },
    },
    empty: {
      label: 'Дел нет',
      description: 'Ничего не ждёт: только «Главное меню».',
      params: {},
      data: { total: 0, page: 0 },
    },
    other: {
      label: 'Незнакомое дело',
      description:
        'Дело вида, которого UI не знает: «k из N» и подсказка решить по уведомлению, кнопок решения нет.',
      params: {},
      data: { total: 2, page: 0, card: { kind: 'other', waitingDays: 5 } },
    },
    long: {
      label: 'Длинные имя и ник',
      description:
        'Длинные имя и ник подавшего и строка итога — проверка лимитов сообщения мессенджера.',
      params: { page: 1, ...DECIDED_ALIYA },
      data: {
        total: 12,
        page: 1,
        card: {
          ...BAUYRZHAN_CARD,
          person: { ...BAUYRZHAN, name: LONG_STUDENT_NAME, nick: LONG_NICK },
          requestedAt: Date.UTC(2026, 7, 5, 9, 35),
          waitingDays: 128,
        },
        decided: {
          kind: 'groupJoinRequest',
          outcome: 'approved',
          person: { ...ALIYA, name: LONG_STUDENT_NAME, nick: LONG_NICK },
          already: false,
        },
      },
    },
    outsider: {
      label: 'Участник без основания',
      description:
        'Первое из трёх дел — участник с именем и ником, в группе 9 дней: «Исключить», «Оставить», «Профиль» и листание.',
      params: {},
      data: { total: 3, page: 0, card: DAMIR_CARD },
    },
    outsiderClosedChat: {
      label: 'Участник: личный чат закрыт',
      description:
        'Участник закрыл личный чат с ботом: в карточке строка «Написать ему бот не сможет», ник — чтобы написать самому.',
      params: {},
      data: {
        total: 3,
        page: 0,
        card: { ...DAMIR_CARD, directClosed: true },
      },
    },
    outsiderToday: {
      label: 'Участник вошёл сегодня',
      description: 'Участник вошёл сегодня: «⏳ Ждёт: вошёл сегодня».',
      params: {},
      data: {
        total: 3,
        page: 0,
        card: {
          ...DAMIR_CARD,
          since: Date.UTC(2026, 11, 11, 9, 35),
          waitingDays: 0,
        },
      },
    },
    outsiderNoMoment: {
      label: 'Участник не прочитан',
      description:
        'Участник не прочитан: без момента входа, «Ждёт N дн.» от открытия задачи.',
      params: {},
      data: {
        total: 3,
        page: 0,
        card: {
          kind: 'groupOutsider',
          participantId: DAMIR_PARTICIPANT,
          userId: DAMIR.uuid,
          person: DAMIR,
          waitingDays: 2,
          directClosed: false,
        },
      },
    },
    keptNext: {
      label: 'Оставлен, следующее',
      description:
        'Дамира оставили этим нажатием: строка итога над следующей карточкой — заявкой Алии, первой из двух.',
      params: { page: 0, ...DECIDED_DAMIR },
      data: {
        total: 2,
        page: 0,
        card: ALIYA_CARD,
        decided: {
          kind: 'groupOutsider',
          outcome: 'kept',
          person: DAMIR,
          already: false,
        },
      },
    },
    excludedLast: {
      label: 'Исключён, дел больше нет',
      description:
        'Последнего участника исключили этим нажатием: строка итога над пустым списком.',
      params: DECIDED_DAMIR,
      data: {
        total: 0,
        page: 0,
        decided: {
          kind: 'groupOutsider',
          outcome: 'excluded',
          person: DAMIR,
          already: false,
        },
      },
    },
    outsiderAlready: {
      label: 'Участник уже решён',
      description:
        'Дамира раньше оставил другой организатор: «Это дело уже решено» над следующей карточкой.',
      params: { ...DECIDED_DAMIR, alreadyDecided: true },
      data: {
        total: 1,
        page: 0,
        card: BAUYRZHAN_CARD,
        decided: {
          kind: 'groupOutsider',
          outcome: 'kept',
          person: DAMIR,
          already: true,
        },
      },
    },
    outsiderGone: {
      label: 'Участник уже не ждёт',
      description:
        'Дамир вышел из группы или получил основание до нажатия: «Это дело уже не ждёт решения» над следующей карточкой.',
      params: { ...DECIDED_DAMIR, alreadyDecided: true },
      data: {
        total: 1,
        page: 0,
        card: BAUYRZHAN_CARD,
        decided: {
          kind: 'groupOutsider',
          outcome: 'gone',
          person: DAMIR,
          already: true,
        },
      },
    },
    outsiderLong: {
      label: 'Участник: длинные имя и ник',
      description:
        'Длинные имя и ник участника и строка итога с длинным именем — проверка лимитов сообщения мессенджера.',
      params: { page: 1, ...DECIDED_DAMIR },
      data: {
        total: 12,
        page: 1,
        card: {
          ...DAMIR_CARD,
          person: { ...DAMIR, name: LONG_STUDENT_NAME, nick: LONG_NICK },
          since: Date.UTC(2026, 7, 5, 9, 35),
          waitingDays: 128,
        },
        decided: {
          kind: 'groupOutsider',
          outcome: 'excluded',
          person: { ...DAMIR, name: LONG_STUDENT_NAME, nick: LONG_NICK },
          already: false,
        },
      },
    },
    questionnaire: {
      label: 'Начатая анкета',
      description:
        'Первое из двух дел — начатая анкета по курсу: пояснение, курс, «Осталось вопросов: 3 из 10», «Продолжить анкету», «Прервать анкету» и «След.».',
      params: {},
      data: { total: 2, page: 0, card: QUESTIONNAIRE_CARD },
    },
    questionnaireNoCourse: {
      label: 'Анкета без курса',
      description:
        'Курса у анкеты нет или он не прочитан: пояснение без курса, строки «Курс» нет.',
      params: {},
      data: {
        total: 1,
        page: 0,
        card: {
          kind: 'questionnaireComplete',
          questionnaireId: QUESTIONNAIRE_CARD.questionnaireId,
          remaining: 1,
          total: 10,
        },
      },
    },
    questionnaireLong: {
      label: 'Анкета: длинное название курса',
      description:
        'Длинное название курса в пояснении и строке «Курс» — проверка лимитов сообщения мессенджера.',
      params: {},
      data: {
        total: 12,
        page: 11,
        card: { ...QUESTIONNAIRE_CARD, course: LONG_COURSE_TITLE },
      },
    },
  },
});
