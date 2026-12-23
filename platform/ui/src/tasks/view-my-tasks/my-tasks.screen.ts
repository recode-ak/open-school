import { ListClosedChannelsUcDef } from '@o-scl/domain/member/contract';
import { ListMyTasksUcDef, TaskKind } from '@o-scl/domain/task/contract';
import {
  GetTelegramNicksUcDef,
  GetUsersByIdsUcDef,
} from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, PlugShow, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { PersonVo } from '../../profile/shared/person-data';
import { ProfileScreenDef } from '../../profile/view-profile/profile.screen';
import { TaskKindSocketDef } from '../shared/task-kind.socket';

/** Целое от нуля. */
const count = (about: string) =>
  v.pipe(v.number(), v.integer(), v.minValue(0), v.description(about));

/** Карточка дела с вкладом владельца: показ вклада, «о ком» и «сколько ждёт» — сервиса. */
const CaseCard = v.object({
  kind: v.literal('case'),
  case: v.pipe(
    PlugShow.schema(TaskKindSocketDef),
    v.description('Показ вклада владельца дела в место «вид дела»'),
  ),
  about: v.pipe(
    v.optional(
      v.object({
        userId: F.uuid('человека, о ком дело'),
        person: v.pipe(
          v.optional(PersonVo),
          v.description(
            'Человек, о ком дело; профиля нет или чтение отказало — поля нет',
          ),
        ),
        directClosed: v.pipe(
          v.boolean(),
          v.description(
            'Личный чат человека с ботом закрыт — бот не сможет ему написать; профиля нет или чтение отказало — false',
          ),
        ),
      }),
    ),
    v.description('О ком дело — по `who` вклада; дело о себе — поля нет'),
  ),
  waiting: v.pipe(
    v.optional(
      v.object({
        days: count('Календарных дней ожидания по зоне места; сегодня — 0'),
        since: F.timestamp('с которого дело ждёт'),
      }),
    ),
    v.description(
      'Сколько дело ждёт — по `since` вклада; момента нет — поля нет',
    ),
  ),
});

/** Карточка дела, вида которого нет среди вкладов места. */
const OtherCard = v.object({
  kind: v.literal('other'),
  waitingDays: count(
    'Календарных дней ожидания по зоне места от открытия задачи',
  ),
});

/** Человек примеров: Алия, ждёт решения 3 дня. */
const ALIYA = {
  uuid: '00000000-0000-4000-8000-0000000a0101',
  name: 'Алия Студентова',
  nick: 'aliya_s',
  nameSource: 'given',
} as const;

/** Момент примеров: 08.12.2026 09:35 UTC — 14:35 по Уральску. */
const SINCE = Date.UTC(2026, 11, 8, 9, 35);

/** Задача примеров у владельца: `refs` условного вклада. */
const REFS = { caseId: '00000000-0000-4000-8000-0000000c0001' } as const;

/**
 * Худшие длины примера `long` (CH-01): имя и ник человека, предмет дела.
 * Предел названия курса домен не задаёт, поэтому строки примера — не короче
 * строк худшего вклада (анкета по курсу с длинным названием).
 */
const LONG = {
  name: 'Абдуллаева-Кенжебаева Айгерим Сериккызы Младшая',
  nick: 'askar_zhumabaev_uralsk_school_2026',
  subject:
    'Fullstack JavaScript с нуля до первой работы: вёрстка, браузер, Node.js, базы данных, тестирование и командная разработка с ментором',
} as const;

/**
 * Показ условного вклада — литералом по схеме места: сервис не знает своих
 * потребителей, их имён в его Def нет. Два варианта-решения с «что будет».
 */
const SAMPLE_CASE = {
  plug: 'sampleTask',
  key: 'sample.case',
  texts: {
    title: '📌 Дело модуля',
    lines: ['Первая строка сведений', 'Вторая строка сведений'],
    facts: ['📊 Факт дела: 3 из 12'],
  },
  variants: [
    {
      action: 'sampleTask.accept',
      label: '✅ Первый вариант',
      effect: 'что сделает первый вариант',
    },
    {
      action: 'sampleTask.reject',
      label: '❌ Второй вариант',
      effect: 'что сделает второй вариант',
    },
  ],
  given: { refs: REFS },
  take: { who: ALIYA.uuid, since: SINCE },
  data: {},
};

/** Карточка примеров: дело об Алии, ждёт 3 дня, имя и ник есть. */
const CASE_CARD = {
  kind: 'case',
  case: SAMPLE_CASE,
  about: { userId: ALIYA.uuid, person: ALIYA, directClosed: false },
  waiting: { days: 3, since: SINCE },
} as const;

/**
 * «Мои задачи» — экран сервисного модуля: дела, которые ждут вызывающего, —
 * по одной карточке, давние первыми. Задачи и страницу отдаёт
 * `ListMyTasksUcDef`; карточку дела приносит владелец вкладом в место «вид
 * дела» (`TaskKindSocketDef`, путь `card.case`): что случилось, сведения,
 * варианты с «что будет» и заметками итога; дело, которое у владельца уже не
 * ждёт, вклад не показывает — экран его не показывает и не считает. «О ком»
 * (одним `GetUsersByIdsUcDef`, ник — `GetTelegramNicksUcDef`, закрытый личный
 * чат — `ListClosedChannelsUcDef`), «сколько ждёт», «Профиль» и листание —
 * сервиса; вида без вклада — карточка «реши по сообщению». По ссылке
 * «▶️ К задаче» (`kind` и `key`) — карточка этого дела среди своих открытых; закрытое или
 * чужое — как без ключа, с первой карточки. Имён владельцев дел в Def нет:
 * примеры — с условным вкладом.
 */
export const MyTasksScreenDef = ScreenDef.define({
  name: 'myTasks',
  label: '📋 Мои задачи',
  description:
    'Дела, которые ждут меня, по одному: «k из N» и карточка дела. Карточку приносит модуль-владелец дела: что случилось, сведения и варианты решения — у каждого «что будет»; после решения на месте карточки — следующее дело и заметка итога. О ком дело — имя и ник-ссылка, строка о закрытом личном чате, если бот не сможет человеку написать, и «Профиль»; сколько дело ждёт — дни с даты начала. Дело, которое уже не ждёт, не показывается и не считается. Дел нет — «Ничего не ждёт»; дело вида без карточки — «реши по сообщению-уведомлению». Отказ чтения ника — человек без ника, отказ чтения закрытого чата — без строки о нём.',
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
    kind: v.optional(TaskKind),
    key: v.optional(
      v.pipe(
        v.string(),
        v.maxLength(100),
        v.description('Ключ дела у владельца'),
      ),
    ),
  }),
  reads: [
    ListMyTasksUcDef,
    GetUsersByIdsUcDef,
    GetTelegramNicksUcDef,
    ListClosedChannelsUcDef,
  ],
  data: v.object({
    total: count('Сколько дел ждёт меня'),
    page: count('Фактический номер карточки с нуля; дел нет — 0'),
    card: v.pipe(
      v.optional(v.variant('kind', [CaseCard, OtherCard])),
      v.description('Карточка дела страницы; дел нет — поля нет'),
    ),
  }),
  sockets: [{ socket: TaskKindSocketDef, at: 'card.case' }],
  actions: {
    profile: {
      label: '👤 Профиль',
      description:
        'Профиль человека, о ком дело: имя, достижения, связь с ним; виден, когда профиль прочитан.',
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
  exits: {
    mainMenu: {
      label: 'В главное меню',
      description: 'Открываю главное меню.',
      note: false,
    },
  },
  examples: {
    case: {
      label: 'Дело о человеке',
      description:
        'Второе из трёх дел — о человеке с именем и ником, ждёт 3 дня: два варианта с «что будет», «Профиль» и листание.',
      params: {},
      data: { total: 3, page: 1, card: CASE_CARD },
    },
    noNick: {
      label: 'Без ника',
      description: 'У человека дела нет ника: имя без ссылки.',
      params: {},
      data: {
        total: 3,
        page: 1,
        card: {
          ...CASE_CARD,
          about: {
            userId: ALIYA.uuid,
            person: { uuid: ALIYA.uuid, name: ALIYA.name, nameSource: 'given' },
            directClosed: false,
          },
        },
      },
    },
    noProfile: {
      label: 'Без профиля',
      description:
        'Профиль человека дела не прочитан: «Без имени», «Профиля» нет.',
      params: {},
      data: {
        total: 3,
        page: 1,
        card: {
          ...CASE_CARD,
          about: { userId: ALIYA.uuid, directClosed: false },
        },
      },
    },
    closedChat: {
      label: 'Личный чат закрыт',
      description:
        'Человек дела закрыл личный чат с ботом: строка «Написать ему бот не сможет», ник — чтобы написать самому.',
      params: {},
      data: {
        total: 3,
        page: 1,
        card: {
          ...CASE_CARD,
          about: { userId: ALIYA.uuid, person: ALIYA, directClosed: true },
        },
      },
    },
    today: {
      label: 'Ждёт с сегодня',
      description: 'Дело началось сегодня: «⏳ Ждёт: с сегодня».',
      params: {},
      data: {
        total: 3,
        page: 1,
        card: { ...CASE_CARD, waiting: { days: 0, since: SINCE } },
      },
    },
    self: {
      label: 'Дело о себе',
      description:
        'Дело о себе: ни «о ком», ни «Ждёт», ни «Профиля» — только карточка вклада.',
      params: {},
      data: {
        total: 2,
        page: 0,
        card: {
          kind: 'case',
          case: { ...SAMPLE_CASE, take: {} },
        },
      },
    },
    disabledVariant: {
      label: 'Вариант недоступен',
      description:
        'Второй вариант вклада сейчас недоступен: строка с пометкой и причиной вместо «что будет».',
      params: {},
      data: {
        total: 3,
        page: 1,
        card: {
          ...CASE_CARD,
          case: {
            ...SAMPLE_CASE,
            variants: [
              SAMPLE_CASE.variants[0],
              { ...SAMPLE_CASE.variants[1], disabled: 'Сейчас нельзя' },
            ],
          },
        },
      },
    },
    other: {
      label: 'Дело без карточки',
      description:
        'Дело вида, у которого нет вклада: «k из N» и подсказка решить по уведомлению, вариантов нет.',
      params: {},
      data: { total: 2, page: 0, card: { kind: 'other', waitingDays: 5 } },
    },
    empty: {
      label: 'Дел нет',
      description: 'Ничего не ждёт: только «Главное меню».',
      params: {},
      data: { total: 0, page: 0 },
    },
    long: {
      label: 'Длинные имя, ник и карточка',
      description:
        'Длинные имя и ник человека, «что случилось» и три строки сведений не короче худшего вклада, 12 дел — проверка лимитов сообщения мессенджера.',
      params: {},
      data: {
        total: 12,
        page: 11,
        card: {
          kind: 'case',
          case: {
            ...SAMPLE_CASE,
            texts: {
              title: `📌 ${LONG.name} ждёт решения по делу модуля «${LONG.subject}»`,
              lines: [
                `Первая строка сведений о «${LONG.subject}» не закончена. Пока она не завершена, сведения по делу не записаны: следующий шаг придёт только после неё.`,
              ],
              facts: [
                `📚 Факт дела: ${LONG.subject}`,
                '❓ Второй факт дела: 10 из 10',
              ],
            },
            variants: [
              {
                action: 'sampleTask.accept',
                label: '✅ Первый вариант',
                effect:
                  'сделает первое по делу и напишет человеку, почему и что дальше',
              },
              {
                action: 'sampleTask.reject',
                label: '❌ Второй вариант',
                effect:
                  'сделает второе по делу и напишет человеку, почему и как вернуться',
              },
            ],
          },
          about: {
            userId: ALIYA.uuid,
            person: { ...ALIYA, name: LONG.name, nick: LONG.nick },
            directClosed: true,
          },
          waiting: { days: 128, since: Date.UTC(2026, 7, 5, 9, 35) },
        },
      },
    },
  },
});
