import { readFile } from 'node:fs/promises';
import {
  appClock,
  ConsoleLogger,
  FileReplayStore,
  type Logger,
  LogLevel,
  now,
  OpenSchoolApp,
  setGlobalLogger,
  TEST_SCHOOL,
} from '@o-scl/assembly';
import { OldBotRelay } from '@o-scl/moved-bot/relay';
import { Trace } from 'dmg-core/app';
import { TELEGRAM_ALLOWED_UPDATES, TelegramLinks } from 'dmg-ui/tg-bot';
import { Api, webhookCallback } from 'grammy';
import type { DevMode } from '../scripts/dev-mode';
import { createBot } from './bot';
import { devTelegramIdOf, loadConfig, schoolListsOf } from './config';
import { BotCommandMenu } from './infra/bot-command-menu';
import { LogLevelCommand } from './infra/log-level-command';
import { CompositeLogger, FileLogger, TelegramLogger } from './infra/logger';
import { StartGuard } from './infra/start-guard';
import { TelegramGroupSetup } from './infra/telegram-group-setup';
import { TelegramWebhook } from './infra/telegram-webhook';
import { FileConversationStore } from './ui/file-conversation-store';
import { FileLinkStore } from './ui/file-link-store';
import { GrammyBotApi } from './ui/grammy-bot-api';
import { OpenSchoolBot } from './ui/open-school-bot';
import {
  OPEN_SCHOOL_BOT_CONVERSATIONS,
  OPEN_SCHOOL_BOT_LINKS,
} from './ui/open-school-bot.const';
import { UpdateDispatcher } from './ui/update-dispatcher';

/** Потолок тела вебхука: апдейт Telegram много меньше. */
const WEBHOOK_MAX_BODY_BYTES = 1024 * 1024;

const config = loadConfig(process.env);

// ══ Инициализация логгера ══
const consoleLogger = new ConsoleLogger();
consoleLogger.setLogLevel(LogLevel.DEBUG);

const loggersList: Logger[] = [consoleLogger];

// В dev-режиме дублируем лог в dbDir/bot.log для автономной диагностики агентом
if (config.mode === 'development') {
  loggersList.push(new FileLogger(`${config.dbDir}/bot.log`));
}

const loggers: CompositeLogger = new CompositeLogger(loggersList);
setGlobalLogger(loggers);

// TelegramLogger создадим после createBot, но пока есть только consoleLogger
const logger = loggers;

// ══ Логирование активного тестового мира (при наличии world.json в dbDir) ══
try {
  const worldRaw = await readFile(`${config.dbDir}/world.json`, 'utf-8');
  const worldManifest = JSON.parse(worldRaw);
  if (worldManifest?.name && worldManifest?.hash) {
    logger.info(
      'main',
      `[world] Активный мир: ${worldManifest.name} (хеш: ${worldManifest.hash})`,
    );
  }
} catch {
  // На проде или без тестового мира — файла нет, это ожидаемо
}

const bot = createBot(config.botToken);

// ══ Dev-режим: один человек играет людей тестового мира ══
// Код — в runners/bot/scripts/dev-mode.ts (вне прод-пути): динамический импорт
// только с dev-аккаунтом, в production его нет (`devTelegramIdOf`). Создаётся
// до сборки: его часы (`/clock`) — часы приложения, сохранённый сдвиг действует
// до старта заданий.
const devTelegramId = devTelegramIdOf(config);
let devMode: DevMode | undefined;
if (devTelegramId !== undefined) {
  const dev = await import('../scripts/dev-mode');
  devMode = new dev.DevMode({
    dev: devTelegramId,
    dbDir: config.dbDir,
    zone: TEST_SCHOOL.timeZone,
    logger,
    onShift: (before) => app.rescheduleJobs(before),
  });
  const clockText = devMode.clockText();
  if (clockText) logger.info('main', clockText);
}

// Отсев повторов команд DMG по `requestId` переживает рестарт. У беседы `dmg-ui`
// `requestId` случаен на каждое исполнение, поэтому повторная доставка апдейта
// после падения процесса до записи снимка беседы им не отсеивается (известный
// долг пакета `dmg-ui` о повторе действия; решение — до первого замеченного дубля).
const replay = await FileReplayStore.open({
  dir: `${config.dbDir}/replay`,
  clock: devMode?.clock ?? appClock,
});
// Корень сборки (D-50): окружение — простые данные из конфига (ARC-09).
const app = new OpenSchoolApp(
  {
    mode: config.mode,
    dbDir: config.dbDir,
    communityGroup: {
      id: config.communityGroupId,
      url: config.communityGroupUrl,
    },
    studentGroup: {
      id: config.studentGroupId,
      inviteUrl: config.studentGroupInvite,
    },
    replay,
  },
  // Списки школы вне production — для ручной проверки, НЕ УДАЛЯТЬ
  // (`schoolListsOf`, config.ts); в production порт не передаётся.
  // В dev упущенный прогон заданий — через 5 с, а не 3 мин: `/clock` проверяется сразу.
  {
    logger,
    school: schoolListsOf(config),
    ...(devMode ? { jobStartDelayMs: 5_000 } : {}),
    ...(devMode?.clock ? { clock: devMode.clock } : {}),
  },
);
if (
  config.mode === 'production' &&
  (config.schoolMentors || config.schoolOrganizers)
) {
  logger.warn(
    'main',
    'SCHOOL_MENTOR_IDS / SCHOOL_ORGANIZER_IDS в production не действуют: списки школы — в коде сборки (school.ts); удали переменные из окружения',
  );
}

// ══ Бот (dmg-ui): сборка без приёма апдейтов ══
// Беседы и порт Bot API собираются при старте — ошибки сборки видны сразу.
await new StartGuard(logger).run('bot.init', () => bot.init());
// Меню команд: область «по умолчанию» снимается, список личных чатов — после сборки бота.
await new BotCommandMenu(bot.api, logger).clear();
// Настройки группы студентов для Job проверки (форум, история для новичков):
// проблемы — предупреждение в лог и напоминание организаторам при каждом старте.
app.groupSetup.bind(
  new TelegramGroupSetup(bot.api, app.school.studentGroup.id),
);
// Временно (D-DEBT-38): кто новый бот не открывал, тому пишет старый.
// Снять — оставить `new GrammyBotApi(bot.api)`.
const openSchoolApi = OldBotRelay.wrap(new GrammyBotApi(bot.api), {
  env: process.env,
  connect: (token) => new GrammyBotApi(new Api(token)),
  username: bot.botInfo.username,
  logger,
});
const openSchoolBot = new OpenSchoolBot({
  app,
  school: app.school,
  api: devMode ? devMode.wrap(openSchoolApi) : openSchoolApi,
  bot: bot.botInfo.id,
  store: new FileConversationStore(
    `${config.dbDir}/${OPEN_SCHOOL_BOT_CONVERSATIONS}`,
  ),
  logger,
  botAdminUuid: config.botAdminUuid,
  // Имя бота — из `getMe` после `bot.init()`, не из конфига.
  links: {
    store: new FileLinkStore(`${config.dbDir}/${OPEN_SCHOOL_BOT_LINKS}`),
    url: TelegramLinks.url(bot.botInfo.username),
  },
});

await openSchoolBot.publishMenu();

// ══ Жизненный цикл ══
openSchoolBot.start(); // подписки уведомлений dmg-ui — раньше старта job'ов

// ══ Старт периодических заданий (Job) ══
// Ошибка одиночного прогона логируется внутри планировщика, процесс не падает.
app.start();

// ══ TelegramLogger — только если указаны adminTelegramIds ══
if (config.adminTelegramIds.length > 0) {
  if (!config.loggerBotToken) {
    throw new Error(
      'LOGGER_BOT_TOKEN обязателен, когда указаны ADMIN_TELEGRAM_IDS',
    );
  }
  // Создаём отдельный bot только для TelegramLogger (он не запущен, только API)
  const loggerBot = createBot(config.loggerBotToken);
  const telegramLogger = new TelegramLogger(loggerBot, config.adminTelegramIds);
  // INFO в Telegram — только от явно разрешённых источников
  telegramLogger.setSourceLevel('main', LogLevel.INFO);
  telegramLogger.setSourceLevel('top-menu', LogLevel.INFO);
  loggers.addLogger(telegramLogger);
  loggers.info(
    'main',
    `TelegramLogger настроен для ${config.adminTelegramIds.length} админов`,
  );
}

// ══ Верификация бота при старте ══
const adminSubject = (
  await app.callers.resolve(
    config.botAdminUuid,
    Trace.fromRequest({ requestId: crypto.randomUUID() }),
  )
).subject();
if (adminSubject === undefined) {
  throw new Error(
    `BOT_ADMIN_UUID не найден: пользователь ${config.botAdminUuid} не существует`,
  );
}
if (!adminSubject.isAdmin()) {
  throw new Error(
    `BOT_ADMIN_UUID имеет недостаточные права: у пользователя ${config.botAdminUuid} нет роли ADMIN`,
  );
}
logger.info('main', 'Верификация бота пройдена: ADMIN подтверждён');

// ══ Приём апдейтов: единственный middleware бота ══
// Порядок внутри очереди чата: dev-режим (команды, подмена автора, отказ) →
// `/log_level` → беседа.
UpdateDispatcher.install(bot, {
  bot: openSchoolBot,
  communityChat: String(app.school.communityGroup.id),
  studentChat: String(app.school.studentGroup.id),
  logger,
  admin: new LogLevelCommand({
    adminTelegramIds: config.adminTelegramIds,
    logger,
  }),
  ...(devMode ? { dev: devMode } : {}),
});

// ══ Запуск: polling или webhook ══
let server: ReturnType<typeof Bun.serve> | undefined;
if (config.botMode === 'webhook') {
  const webhookUrl = config.webhookUrl;
  if (!webhookUrl) {
    throw new Error('WEBHOOK_URL обязателен при BOT_MODE=webhook');
  }

  const webhookSecret = config.webhookSecret;
  if (!webhookSecret) {
    throw new Error('WEBHOOK_SECRET обязателен при BOT_MODE=webhook');
  }

  const fullWebhookUrl = `${webhookUrl.replace(/\/+$/, '')}${config.webhookPath}`;
  const webhook = new TelegramWebhook({
    url: fullWebhookUrl,
    path: config.webhookPath,
    secret: webhookSecret,
    logger,
  });
  await webhook.install(bot.api);
  logger.info('main', `Webhook установлен: ${fullWebhookUrl}`);

  const handler = webhookCallback(bot, 'bun');

  server = Bun.serve({
    hostname: '127.0.0.1',
    port: config.webhookPort,
    maxRequestBodySize: WEBHOOK_MAX_BODY_BYTES,
    fetch: (req) => webhook.fetch(req, handler),
  });

  logger.info(
    'main',
    `Бот запущен в режиме webhook на порту ${config.webhookPort}`,
  );
} else {
  bot.start({ allowed_updates: [...TELEGRAM_ALLOWED_UPDATES] });
  logger.info('main', 'Бот запущен в режиме polling');
}

// ══ Dev-режим: список персон — приветствием в чат ══
if (devMode && devTelegramId !== undefined) {
  // Исходный api: приветствие — самому dev-аккаунту
  await bot.api.sendMessage(devTelegramId, devMode.greeting()).catch(() => {
    logger.warn(
      'main',
      'Не удалось прислать приветствие dev-режима (напиши боту /start)',
    );
  });
}

// ══ Graceful shutdown: SIGINT / SIGTERM ══
// Обёртки запуска (bun run и т.п.) дублируют сигнал: одиночный Ctrl+C
// доходит дважды — напрямую от терминала + пересылка от обёртки.
// Дубликат в первые FORCE_EXIT_MS игнорируем; сигнал спустя паузу
// (реальное второе нажатие при зависшем shutdown) — форс-выход.
const FORCE_EXIT_MS = 2000;
let shuttingDown = false;
let firstSignalAt = 0;
async function shutdown(signal: string): Promise<void> {
  const currentMs = now().getTime();
  if (shuttingDown) {
    if (currentMs - firstSignalAt < FORCE_EXIT_MS) {
      logger.debug('main', `Дубликат ${signal} — игнорирую, graceful уже идёт`);
      return;
    }
    // Повторный сигнал спустя паузу — немедленный выход (не ждём зависших операций)
    logger.warn('main', `Повторный ${signal} — немедленный выход`);
    process.exit(1);
  }
  shuttingDown = true;
  firstSignalAt = currentMs;
  logger.info('main', `Получен ${signal} — graceful shutdown`);

  try {
    // 1. API: остановка периодических заданий — ждёт идущие прогоны (D-149)
    await app.stop();
    // 2. Бот: отписка уведомлений, затем беседы
    await openSchoolBot.close();
    // 3. Транспорт бота
    if (config.botMode === 'webhook') {
      server?.stop(true);
    } else {
      await bot.stop();
    }
  } catch (err) {
    logger.error(
      'main',
      `Ошибка при завершении: ${err instanceof Error ? err.name : typeof err}`,
    );
  }

  logger.info('main', 'Graceful shutdown завершён');
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
