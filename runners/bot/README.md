# Бот Open School — Telegram-бот платформы

Telegram-бот платформы open-school на grammy. Экраны, беседа и тексты —
пакет `dmg-ui` (см. `node_modules/dmg-ui/llms.txt`):
Grammy-слой — тонкий адаптер апдейтов, беседу, экраны и тексты собирает
`dmg-ui`, домен вызывается экранами через UC.

## Структура

```
runners/bot/
  src/
    main.ts                       # Точка входа: config → OpenSchoolApp → OpenSchoolBot → UpdateDispatcher → бот
    bot.ts                        # createBot(token) — Grammy-бот без сессий
    context.ts                    # BotContext = Context
    config.ts                     # BotConfig (токены, группа школы, админы)
    ui/                           # Оболочка канала dmg-ui (D-OS-7): не выходит за свой каталог
      open-school-bot.ts          # OpenSchoolBot — беседа dmg-ui: приём апдейтов, меню команд, тексты
      open-school-bot.types.ts    # типы сборки беседы и её портов
      open-school-bot.const.ts    # точки входа, зарезервированные команды, каталоги данных, тексты
      open-school-bot.graph.ts    # вход графа: точки входа и экраны беседы
      update-dispatcher.ts        # UpdateDispatcher — единственная дверь апдейтов (очередь чата → dev → /log_level → беседа)
      updates-in-flight.ts        # UpdatesInFlight — принятое, но не законченное: ожидание и счёт для остановки
      update-keys.ts              # UpdateKeys — ключ очереди апдейта
      chat-queues.ts              # ChatQueues — порядок апдейтов одного чата до передачи беседе
      stale-buttons.ts            # StaleButtons — заглушка кнопок прошлых версий: ответ и вход /start
      telegram-guests.ts          # TelegramGuests — личное обращение: регистрация, сверка ника и признака личного канала
      student-group-guard.ts      # StudentGroupGuard — «в группе студентов нужен аккаунт»: заявка и прямое вступление
      school-organizers.ts        # SchoolOrganizers — организаторы школы как адресаты Telegram
      student-group-notices.ts    # StudentGroupNotices — тексты сторожа (D-DEBT-21)
      school-person-places.ts     # SchoolPersonPlaces — зона и язык человека на показ экрана
      open-school-communities.ts  # группа студентов: события группы
      group-community.ts          # привязка группы школы к сообществу
      group-stream-topics.ts      # темы потоков в группе
      telegram-people.ts          # человек Telegram по апдейту
      file-conversation-store.ts  # снимки бесед (DB_DIR/conversations)
      file-link-store.ts          # ссылки на экраны (DB_DIR/links)
      grammy-bot-api.ts           # порт BotApi поверх grammy
      repeat-signals.ts           # отсев повторов входов беседы
      open-school-bot-views.ts    # представления школы для беседы
    infra/
      log-level-command.ts        # LogLevelCommand — /log_level (админы, личный чат)
      bot-command-menu.ts         # BotCommandMenu — clear(): снимает область default меню команд
      telegram-webhook.ts         # вебхук grammy (прод)
      start-guard.ts              # сторож старта: единственный экземпляр бота
      bot-shutdown.ts             # BotShutdown — остановка: приём → задания → начатое → беседы, общий срок
      telegram-group-setup.ts     # настройка группы школы
      logger/                     # TelegramLogger, FileLogger, CompositeLogger
    shared/
      markdown.ts                 # safeConvert: Markdown → Telegram MarkdownV2 (рассылка уроков)
  scripts/                        # dev-mode, chat-case, seed-fixtures, world-check/list — инструменты фикстурного мира
  tests/
    helpers/
      open-school-world.ts        # OpenSchoolWorld — мир dmg-ui над боевой сборкой и копией мира данных
      open-school-node.ts         # OpenSchoolNode — узел мира: grammy, UpdateDispatcher, OpenSchoolBot
      test-app.ts                 # createTestApp() — мир бота над TestOpenSchoolApp (@o-scl/assembly/testing)
      fixture-loader.ts           # copy-on-write фикстуры
      markdown-validator.ts       # валидатор MarkdownV2 — оракул тестов safeConvert
    worlds/                       # декларативные миры фикстур
    fixtures/data-capsule/        # Капсула данных релиза 0.5.0
    mentor/ wish/                 # Интеграционные тесты
    e2e/                          # Сквозные сценарии «пользователь жмёт кнопки»
```

## Поток данных

```
Telegram (polling / вебхук) → grammy → UpdateDispatcher
  → ChatQueues (ключ чата) → dev-режим → /log_level → OpenSchoolBot.receive
  → беседа dmg-ui → экран фронта → UC домена
```

- **`UpdateDispatcher`** — единственный middleware бота: апдейт одного чата
  передаётся беседе по порядку, разные чаты друг друга не ждут; конца ответа
  очередь не ждёт — дальше порядок держит `dmg-ui`. Команды dev-режима
  (`/persona`, `/clock`) отвечают в чат и дальше не идут; автор апдейта
  dev-аккаунта подменяется персоной, чужой апдейт от имени персоны отклоняется.
- **`OpenSchoolBot`** принимает апдейт беседой `dmg-ui`: разбор команд и нажатий —
  `TelegramSignals` пакета, повтор доставки отсеивает снимок беседы (`SeenIds`).
- **`StaleButtons`** отвечает на нажатие кнопки прошлых версий бота и заменяет
  апдейт входом `/start`; данные кнопки не читаются и не логируются.
- **Домен** вызывается экранами беседы через UC; раннер своего домена не держит.

## Соглашения

- **Тексты и разметка** — `TextBuilder`/`dmg-ui`: раннер не собирает `parse_mode`
  сам. Из `shared/markdown.ts` живая одна `safeConvert` — ею пользуется рассылка
  уроков (`scripts/distribute-lesson.ts`).
- **Лог без данных:** ни telegramId, ни текстов сообщений, ни `callback_data`
  (ERR-07).
- **Канал `src/ui/`** не импортирует `../infra` и `../context` (D-OS-7,
  `UiCodeScanner`): зависимости приходят портами через конструктор, сборка — в
  `main.ts` и `OpenSchoolNode`. Сторож — `bun run arch:check`.

## Запуск

```bash
# Разработка (с фикстурами — «театр одного актёра":
# все роли фикстурного мира играешь ты, переключение /persona)
bun run dev:fixtures               # свежий мир при каждом запуске
KEEP_WORLD=1 bun run dev:fixtures  # не пересеивать: текущий мир и правки живут
# Люди и полисы мира — свои: USERS_URL, POLIS_URL и FEED_URL из .env команда не берёт, иначе персонажи попали бы в сервисы

# Кейс живого прогона (docs/guides/testing/live-run.md)
bun run case:walk <файл> [стенограмма]  # предпрогон в мире, без токена
bun run case:live <файл>                # скрипт панели для web Telegram

# Продакшен
NODE_ENV=production bun run runners/bot/src/main.ts
```

## Тестирование

```bash
# Все тесты бота
bun test runners/bot

# Только конкретный файл
bun test runners/bot/tests/e2e/entry.e2e.test.ts
```

## Связанные документы

- [Фронт проекта](../../docs/guides/architecture/frontend.md) — эталон, оболочка, запреты кода
- [Устройство репозитория](../../docs/guides/architecture/layout.md) — пакеты по осям
- `node_modules/dmg-ui/llms.txt` — вход документации беседы и каналов
