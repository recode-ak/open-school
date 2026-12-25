import {
  type ChatEntryPointSpec,
  type ConversationTextOverrides,
  HELP_SECTION_TEXTS,
} from 'dmg-ui/chat-ui';
import type { UiChannelSpec } from 'dmg-ui/graph';

/**
 * Каналы проекта для слоёв фронта (D-UI-117): представления школы — общие
 * представления мессенджера `chat`; Telegram даёт оболочка раннера, своих
 * перекрытий у канала нет.
 */
export const OPEN_SCHOOL_CHANNELS: readonly UiChannelSpec[] = [
  { name: 'chat' },
];

/**
 * Точки входа `openSchoolBot` — один массив для графа и приёма апдейтов
 * (`TelegramUpdates`, TG-05). Граф показывает «/start → меню» этой сборки.
 * Ссылки `t.me/<бот>?start=<ключ>`: `courses` — каталог, `newStream` —
 * мастер нового потока, `study` — хаб «Моя учёба»; команда `/study` открывает
 * тот же хаб без ссылки, команда `/tasks` — «Мои задачи», команда
 * `/agent` — разговор с агентом, вопрос можно дописать к ней; `/about_agent` —
 * рассказ о нём, в меню команд её нет: называет «❓ Помощь». Точки `menu` —
 * команды `/start`, `/study`, `/tasks` и `/agent` в меню команд бота
 * (`OpenSchoolBot.publishMenu`).
 */
export const OPEN_SCHOOL_BOT_ENTRY_POINTS: readonly ChatEntryPointSpec[] = [
  { entry: 'start', via: 'menu', key: 'start' },
  { entry: 'courses', via: 'link', key: 'courses' },
  { entry: 'newStream', via: 'link', key: 'newStream' },
  { entry: 'study', via: 'link', key: 'study' },
  { entry: 'study', via: 'menu', key: 'study' },
  { entry: 'tasks', via: 'menu', key: 'tasks' },
  { entry: 'agent', via: 'menu', key: 'agent' },
  { entry: 'aboutAgent', via: 'command', key: 'about_agent' },
];

/**
 * Описания зарезервированных команд беседы для меню команд (D-UI-127);
 * `/back` не публикуется.
 */
export const OPEN_SCHOOL_BOT_RESERVED_COMMANDS = {
  cancel: 'Отменить ввод',
  help: 'Справка',
  link: 'Ссылка на этот экран',
} as const;

/** Язык представлений беседы. */
export const OPEN_SCHOOL_BOT_LOCALE = 'ru-RU';

/** Каталог снимков бесед относительно каталога данных (`DB_DIR`). */
export const OPEN_SCHOOL_BOT_CONVERSATIONS = 'conversations/open-school-bot';

/** Каталог ссылок на экраны относительно каталога данных (`DB_DIR`): файл на код. */
export const OPEN_SCHOOL_BOT_LINKS = 'links/open-school-bot';

/**
 * Ответ на устаревшую кнопку — один текст школы: кнопка прежнего механизма,
 * ушедшего экрана, неизвестной ссылки и исчезнувшего действия. Без живого
 * экрана меню приходит следом (беседа — вход «в начало», D-UI-199 пакета).
 */
export const OPEN_SCHOOL_BOT_STALE_ANSWER = 'Кнопка устарела.';

/**
 * Сервис людей молчит, а в копии человека нет: он мог писать боту и раньше,
 * поэтому не приветствие новичка (D-OS-25).
 */
export const OPEN_SCHOOL_BOT_UNKNOWN_PERSON =
  'Сейчас не могу тебя узнать: часть школы не отвечает. Попробуй через пару минут.';

/**
 * Справка беседы: тексты разделов — пакета, перед ними — агент школы. Своей
 * кнопки справка пакета не берёт, поэтому рассказ об агенте — командой.
 */
const HELP: ConversationTextOverrides['help'] = {
  ...HELP_SECTION_TEXTS,
  heading: [
    '🤖 Спроси агента своими словами: /agent',
    'Как он работает и куда уходят вопросы: /about_agent',
    '',
    HELP_SECTION_TEXTS.heading,
  ].join('\n'),
  buttons: { ...HELP_SECTION_TEXTS.buttons, revision: 1 },
  input: { ...HELP_SECTION_TEXTS.input, revision: 1 },
  more: { ...HELP_SECTION_TEXTS.more, revision: 1 },
  notices: { ...HELP_SECTION_TEXTS.notices, revision: 1 },
  commands: { ...HELP_SECTION_TEXTS.commands, revision: 1 },
};

/** Тексты беседы, которые приложение заменяет (D-UI-92 пакета). */
export const OPEN_SCHOOL_BOT_TEXTS: ConversationTextOverrides = {
  closed: OPEN_SCHOOL_BOT_STALE_ANSWER,
  unknownRef: OPEN_SCHOOL_BOT_STALE_ANSWER,
  help: HELP,
};
