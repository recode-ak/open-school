import { TEST_SCHOOL } from '@o-scl/assembly';
import type { AppMode } from 'dmg-core/app';
import * as v from 'valibot';

/** Список uuid через запятую (`SCHOOL_MENTOR_IDS`, `SCHOOL_ORGANIZER_IDS`). */
const uuidList = (message: string) =>
  v.pipe(
    v.string(),
    v.transform((input) =>
      input
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    ),
    v.array(v.pipe(v.string(), v.uuid(message))),
  );

/**
 * Схема валидации конфигурации бота.
 * Bun загружает .env автоматически — dotenv не требуется.
 */
export const BotConfigSchema = v.pipe(
  v.object({
    botToken: v.pipe(v.string(), v.nonEmpty('BOT_TOKEN не может быть пустым')),
    communityGroupUrl: v.pipe(
      v.string(),
      v.nonEmpty('COMMUNITY_GROUP_URL не может быть пустым'),
    ),
    communityGroupId: v.pipe(
      v.number(),
      v.integer('COMMUNITY_GROUP_ID должен быть целым числом'),
    ),
    studentGroupId: v.pipe(
      v.number(),
      v.integer('STUDENT_GROUP_ID должен быть целым числом'),
    ),
    studentGroupInvite: v.pipe(
      v.string(),
      v.nonEmpty('STUDENT_GROUP_INVITE не может быть пустым'),
    ),
    mode: v.picklist(
      [
        'test',
        'development',
        'production',
      ] as const satisfies readonly AppMode[],
      'NODE_ENV должен быть test, development или production',
    ),
    dbDir: v.optional(
      v.pipe(v.string(), v.nonEmpty('DB_DIR не может быть пустым')),
      './data',
    ),

    // ══ Люди: адрес сервиса `open-users`; не задан — файл людей в dbDir ══
    // Годность адреса — `usersSource` сборки: то же правило у скриптов.
    usersUrl: v.optional(v.string()),

    // ══ Полис: адрес сервиса `open-polis`; не задан — примеры в памяти ══
    // Годность адреса — `polisSource` сборки.
    polisUrl: v.optional(v.string()),

    // ══ Шина: адрес, откуда приходят вести polis о делах; не задан — её нет ══
    // Годность адреса — `feedSource` сборки.
    feedUrl: v.optional(v.string()),

    // ══ Агент: ключ DeepSeek; не задан — отвечает отказом, бот работает ══
    deepseekApiKey: v.optional(v.string()),

    // ══ Режим бота ══
    botMode: v.optional(v.picklist(['polling', 'webhook']), 'polling'),

    // ══ Dev-режим: подмена личности (runners/bot/scripts/dev-mode.ts) ══
    // Только для локальной разработки: этот аккаунт играет людей тестового
    // мира (`/persona`). Применяет `devTelegramIdOf`; в production не действует.
    devTelegramId: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1))),

    // ══ Webhook (только если botMode = 'webhook') ══
    webhookUrl: v.optional(v.string()),
    webhookPort: v.optional(
      v.pipe(v.number(), v.minValue(1), v.maxValue(65535)),
      8443,
    ),
    webhookPath: v.optional(v.pipe(v.string(), v.nonEmpty()), '/webhook'),
    webhookSecret: v.optional(
      v.pipe(
        v.string(),
        v.regex(
          /^[A-Za-z0-9_-]{1,256}$/,
          'WEBHOOK_SECRET: 1–256 знаков A–Z, a–z, 0–9, _ и -',
        ),
      ),
    ),

    // ══ Токен для TelegramLogger (отдельный бот, чтобы не пересекался с основным) ══
    loggerBotToken: v.optional(v.string(), ''),

    // ══ Администраторы для уведомлений ══
    adminTelegramIds: v.optional(
      v.pipe(
        v.string(),
        v.transform((input) =>
          input
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .map((s) => Number(s))
            .filter((n) => !Number.isNaN(n)),
        ),
      ),
      '',
    ),

    // ══ Списки школы вне production — НЕ УДАЛЯТЬ ══
    // Права ментора и организатора школы берутся из списков школы. В production
    // они только в коде сборки (`runners/assembly/src/school/school.ts`), а вне
    // production их задают при запуске: иначе в dev:fixtures и на копии данных
    // нет ни одного ментора и организатора, и ручная проверка мастера потока,
    // его правки и заявок в группу невозможна. Однажды это уже вырезали вместе
    // с прод-переменной — не повторять. Применяет `schoolListsOf`; в production
    // значения игнорируются.
    schoolMentors: v.optional(uuidList('SCHOOL_MENTOR_IDS: некорректный UUID')),
    schoolOrganizers: v.optional(
      uuidList('SCHOOL_ORGANIZER_IDS: некорректный UUID'),
    ),
  }),
  v.check(
    ({ mode, usersUrl }) => mode !== 'production' || usersUrl !== undefined,
    'USERS_URL обязателен в production: людей отдаёт сервис open-users',
  ),
  v.check(
    ({ mode, polisUrl }) => mode !== 'production' || polisUrl !== undefined,
    'POLIS_URL обязателен в production: потоки ведутся в сервисе open-polis',
  ),
  v.check(
    ({ mode, feedUrl }) => mode !== 'production' || feedUrl !== undefined,
    'FEED_URL обязателен в production: без шины никто не узнает о новой задаче',
  ),
);

export type BotConfig = v.InferOutput<typeof BotConfigSchema>;

/** Переменные окружения процесса — их читает точка входа раннера (ARC-09). */
export type BotEnv = Readonly<Record<string, string | undefined>>;

/**
 * Валидирует конфигурацию из переменных окружения `env`: `main.ts` передаёт
 * `process.env` (ARC-09). Bun загружает .env автоматически — dotenv не требуется.
 */
export function loadConfig(env: BotEnv): BotConfig {
  const raw = {
    botToken: env.BOT_TOKEN,
    communityGroupUrl: env.COMMUNITY_GROUP_URL,
    communityGroupId: env.COMMUNITY_GROUP_ID
      ? Number(env.COMMUNITY_GROUP_ID)
      : undefined,
    studentGroupId: env.STUDENT_GROUP_ID
      ? Number(env.STUDENT_GROUP_ID)
      : undefined,
    studentGroupInvite: env.STUDENT_GROUP_INVITE,
    deepseekApiKey: env.DEEPSEEK_API_KEY?.trim() || undefined,
    mode: env.NODE_ENV,
    botMode: env.BOT_MODE,
    webhookUrl: env.WEBHOOK_URL,
    webhookPort: env.WEBHOOK_PORT ? Number(env.WEBHOOK_PORT) : undefined,
    webhookPath: env.WEBHOOK_PATH,
    webhookSecret: env.WEBHOOK_SECRET || undefined,
    adminTelegramIds: env.ADMIN_TELEGRAM_IDS,
    loggerBotToken: env.LOGGER_BOT_TOKEN,
    dbDir: env.DB_DIR,
    usersUrl: env.USERS_URL || undefined,
    polisUrl: env.POLIS_URL || undefined,
    feedUrl: env.FEED_URL || undefined,
    devTelegramId: env.DEV_TELEGRAM_ID
      ? Number(env.DEV_TELEGRAM_ID)
      : undefined,
    schoolMentors: env.SCHOOL_MENTOR_IDS,
    schoolOrganizers: env.SCHOOL_ORGANIZER_IDS,
  };

  return v.parse(BotConfigSchema, raw);
}

/**
 * Dev-аккаунт, если dev-режим включён. Production — `undefined`: попавшая в
 * окружение `DEV_TELEGRAM_ID` подмену личности не включает.
 */
export function devTelegramIdOf(config: BotConfig): number | undefined {
  return config.mode === 'production' ? undefined : config.devTelegramId;
}

/** Списки школы для порта `OpenSchoolAppPorts.school`. */
export type SchoolLists = {
  readonly mentors: readonly string[];
  readonly organizers: readonly string[];
};

/**
 * Списки школы для запуска вне production — НЕ УДАЛЯТЬ (см. схему выше).
 * Production — `undefined`: права только из кода, порт `school` там
 * запрещён (`OpenSchoolApp`). Вне production — `SCHOOL_*_IDS`, а не заданный список —
 * из `TEST_SCHOOL`: его люди совпадают с миром `core-education`
 * (`dev:fixtures`; сверку держит `dev-persona-world.test.ts`).
 */
export function schoolListsOf(config: BotConfig): SchoolLists | undefined {
  if (config.mode === 'production') return undefined;
  return {
    mentors: config.schoolMentors ?? TEST_SCHOOL.mentors,
    organizers: config.schoolOrganizers ?? TEST_SCHOOL.organizers,
  };
}
