import { GroupJoinRequestStatus } from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import * as v from 'valibot';
import { PersonVo } from '../../profile/shared/person-data';
import { LONG_STUDENT_NAME } from './inactivity-data';
import { NOTICE_EXAMPLE_IDS } from './notice-example-ids';

/**
 * Имя человека группы студентов (подавший заявку, вошедший без основания).
 * Профиль заводит регистрация гостя (`TelegramGuests`); профиля нет — поля
 * нет, и представление пишет текст без имени. Ник — отдельное поле: он тоже
 * необязателен.
 */
export const GroupMemberName = v.optional(
  v.pipe(
    v.string(),
    v.description('Имя человека; профиль не заведён — поля нет'),
  ),
);

/** Ник человека (`@username`): нет в профиле — поля нет, скобок в тексте нет. */
export const GroupMemberNick = v.optional(
  v.pipe(v.string(), v.description('Ник человека; нет в профиле — поля нет')),
);

/** Поля данных экрана заявки в группу студентов. */
export const GroupRequestFields = {
  applicant: v.pipe(
    v.optional(PersonVo),
    v.description('Подавший заявку; профиль не найден — поля нет'),
  ),
  requestedAt: F.timestamp('подачи заявки'),
  status: GroupJoinRequestStatus,
  decisionLabel: v.optional(
    v.pipe(
      v.string(),
      v.description('Строка итога решённой заявки; ждёт решения — поля нет'),
    ),
  ),
  directClosed: v.pipe(
    v.boolean(),
    v.description(
      'Личный чат подавшего с ботом закрыт — бот не сможет ему написать',
    ),
  ),
};

/** Строка списка «Участников без основания». */
export const GroupOutsiderRow = v.object({
  participantId: F.uuid('участника группы'),
  label: v.pipe(
    v.string(),
    v.description('Готовая подпись кнопки строки «🚪 Исключить: <имя>»'),
  ),
  name: GroupMemberName,
  nick: GroupMemberNick,
  since: F.timestamp('входа в группу'),
  directClosed: v.pipe(
    v.boolean(),
    v.description(
      'Личный чат участника с ботом закрыт — бот не сможет ему написать',
    ),
  ),
  keepLabel: v.pipe(
    v.string(),
    v.description('Подпись второй кнопки строки — «✅ Оставить»'),
  ),
});

/**
 * Тексты заявки в группу студентов: заголовок — один на экран заявки и дело
 * «Моих задач» (вклад `groupJoinTask`); строки итога решённой заявки ставит
 * код экрана заявки по статусу.
 */
export const GROUP_REQUEST_TEXTS = {
  head: '🙋 Заявка в группу студентов',
  approved: '✅ Заявка принята: человек в группе студентов.',
  declined: '❌ Заявка отклонена: в группу человек не войдёт.',
} as const;

/**
 * Общее сообщений о выводе из группы студентов: исключённому организатором
 * (`groupOutsiderExcluded`), убранному при пересмотре выпускников
 * (`alumniGroupExcluded`) и выведенному после удаления темы потока
 * (`topicGroupExcluded`) — заголовок, путь назад записью на поток и подпись
 * кнопки-ссылки с заявкой в группу.
 */
export const GROUP_EXCLUDED_TEXTS = {
  title: '🚪 Ты больше не в группе студентов школы',
  enrollBack:
    'Вернуться можно: запишешься на поток — войдёшь в группу сам, потоки — в разделе «Школа».',
  askBack: '🙋 Попроситься обратно',
} as const;

/**
 * Заметки решения об участнике без основания — один источник на экран
 * «Участники без основания» и дело «Моих задач» (вклад `groupOutsiderTask`):
 * после успеха и по коду отказа «решать уже не нужно». `{name}` — имя
 * участника из данных экрана или вклада.
 */
export const GROUP_OUTSIDER_NOTES = {
  excluded: '🚪 Участник исключён из группы студентов: {name}.',
  kept: '✅ Участник оставлен в группе студентов: {name}.',
  notOutsider:
    'ℹ️ Решать уже не нужно: {name} — решение уже принято, человек вышел из группы или теперь учится.',
  hasBasis: 'ℹ️ Решать уже не нужно: {name} теперь учится или работает в школе.',
  notFound: 'ℹ️ Решать уже не нужно: {name} — участник группы не найден.',
} as const;

/** Подпись пропуска шага слова при отклонении заявки: она же кнопка решения. */
export const GROUP_DECLINE_SKIP = 'Отклонить без слова';

/** Подпись пропуска шага слова при исключении: она же кнопка решения. */
export const GROUP_EXCLUDE_SKIP = 'Исключить без слова';

/**
 * Слово организатора при отказе — правка смысла поля `note` для экранов, где
 * организатор отклоняет заявку: экран заявки и карточка «Моих задач». Шаг поля
 * — он же подтверждение: подсказка говорит, что получит человек, кнопка
 * пропуска (`GROUP_DECLINE_SKIP`) отклоняет без слова.
 */
export const GROUP_DECLINE_NOTE = {
  label: '📝 Слово организатора — необязательно',
  hint: `Бот напишет человеку: заявку не приняли, группа — для студентов, менторов и организаторов школы, и где посмотреть школу без группы. Твоё слово он увидит под причиной. Напиши слово — заявка отклонится с ним. Нечего добавить — жми «${GROUP_DECLINE_SKIP}».`,
} as const;

/**
 * Слово организатора при исключении — правка смысла поля `note` для карточки
 * «Моих задач». Шаг поля — он же подтверждение: подсказка говорит, что получит
 * человек, кнопка пропуска (`GROUP_EXCLUDE_SKIP`) исключает без слова.
 */
export const GROUP_EXCLUDE_NOTE = {
  label: '📝 Слово организатора — необязательно',
  hint: `Бот напишет человеку: он больше не в группе, группа — для студентов, менторов и организаторов школы, и как вернуться. Твоё слово он увидит под причиной. Напиши слово — участник будет исключён с ним. Нечего добавить — жми «${GROUP_EXCLUDE_SKIP}».`,
} as const;

/**
 * Подтверждения решения об участнике без основания: «Исключить» — только
 * экран «Участники без основания» (на карточке «Моих задач» вместо него шаг
 * слова, `GROUP_EXCLUDE_NOTE`), «Оставить» — одно на оба экрана.
 */
export const GROUP_OUTSIDER_CONFIRM = {
  exclude: {
    label: 'Исключить участника из группы студентов школы?',
    description:
      'Человек выйдет из группы. Бот напишет ему: он больше не в группе, группа — для студентов, менторов и организаторов школы, и как вернуться.',
  },
  keep: {
    label: 'Оставить в группе студентов школы?',
    description: 'Больше спрашивать о нём не буду.',
  },
} as const;

/**
 * Слово организатора в данных уведомления человеку (отказ в заявке,
 * исключение): из события как есть; режет по лимиту и экранирует транспорт.
 */
export const OrganizerNoteField = v.optional(
  v.pipe(
    v.string(),
    v.description('Слово организатора, как он его ввёл; нет — поля нет'),
  ),
);

/** Ник в примерах: проверка длины сообщения (CH-01). */
export const LONG_NICK = 'askar_zhumabaev_uralsk_school_2026';

/** Имя со спецсимволами MarkdownV2 (`_`, `*`, `[`, `]`) — проверка экранирования. */
export const MARKDOWN_NAME = 'Иван_Петров*Студентов[1]';

/** Ник со спецсимволом MarkdownV2 (`_`) — проверка экранирования. */
export const MARKDOWN_NICK = 'ivan_petrov_student';

/** Имя и ник человека в примерах уведомлений и экранов группы студентов. */
export const STUDENT_GROUP_EXAMPLE = {
  name: 'Аскар Жумабаев',
  nick: 'askar_zh',
} as const;

/** Участники в примерах. */
export const GROUP_EXAMPLE_IDS = {
  participant: '00000000-0000-4000-8000-0000000f0001',
  second: '00000000-0000-4000-8000-0000000f0002',
} as const;

/** Payload примеров заявки: по нему код уведомления строит переход к экрану заявки (D-UI-183). */
const APPLICANT_PAYLOAD = {
  participantId: GROUP_EXAMPLE_IDS.participant,
  userId: NOTICE_EXAMPLE_IDS.user,
};

/**
 * Примеры уведомлений организаторам о подавшем заявку в группу студентов (о
 * заявке и о её задержке): имя и ник из профиля, без ника, без профиля,
 * длинные, со спецсимволами MarkdownV2. Данные одни — разнится текст.
 */
export const GROUP_APPLICANT_EXAMPLES = {
  request: {
    label: 'Заявка',
    description: 'Имя и ник подавшего взяты из профиля-гостя.',
    payload: APPLICANT_PAYLOAD,
    data: {
      name: STUDENT_GROUP_EXAMPLE.name,
      nick: STUDENT_GROUP_EXAMPLE.nick,
    },
  },
  noNick: {
    label: 'Без ника',
    description: 'В профиле нет `username` — строки в скобках нет.',
    payload: APPLICANT_PAYLOAD,
    data: { name: STUDENT_GROUP_EXAMPLE.name },
  },
  noProfile: {
    label: 'Без профиля',
    description: 'Профиля подавшего нет — сообщение только о факте заявки.',
    payload: APPLICANT_PAYLOAD,
    data: {},
  },
  long: {
    label: 'Длинное имя и ник',
    description: 'Длинные имя и ник — проверка лимитов сообщения мессенджера.',
    payload: APPLICANT_PAYLOAD,
    data: { name: LONG_STUDENT_NAME, nick: LONG_NICK },
  },
  markdown: {
    label: 'Спецсимволы MarkdownV2',
    description:
      'Имя и ник со спецсимволами MarkdownV2 — проверка экранирования.',
    payload: APPLICANT_PAYLOAD,
    data: { name: MARKDOWN_NAME, nick: MARKDOWN_NICK },
  },
};

/** Моменты в примерах (UTC): 02.12.2026 09:35 и 03.12.2026 04:10. */
export const GROUP_EXAMPLE_AT = {
  first: Date.UTC(2026, 11, 2, 9, 35),
  second: Date.UTC(2026, 11, 3, 4, 10),
} as const;
