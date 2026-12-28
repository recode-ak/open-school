# open-school

Образовательная платформа, направленная на подготовку специалистов через курсы и личное менторство. Проект предоставляет инфраструктуру для менторов (создание и управление контентом) и студентов (прохождение обучения).

## О проекте

open-school — это современная LMS (Learning Management System), построенная на принципах DDD (Domain-Driven Design). Основная цель проекта — обеспечить удобную среду для обмена знаниями, автоматизируя рутинные процессы управления курсами, уроками, пользователями и желаниями пройти курс.

## Документация

Проект следует многоуровневой структуре документации:

1.  **README.md (этот файл)**: Обзор проекта, инструкции по установке и быстрому старту.
2.  **[llms.txt](./llms.txt)** — вход документации:
    -   [docs/](./docs/index.md) — концепция и устройство: продукт, модули, архитектура, решения, эксплуатация; состояние из графа — [docs/state/](./docs/state/index.md).
    -   [AGENTS.md](./AGENTS.md) — правила для агента и маршрут на лист входа; [процесс разработки](./docs/product/index.md); справочное — [docs/guides/ops/](./docs/guides/ops/commands.md) и [docs/guides/](./docs/guides/content/index.md).
    -   [docs/roadmap/](./docs/roadmap/index.md) — планы, долг, открытые вопросы.
    -   [work/](./work/index.md) — работы и треки: очередь, ход, итоги.
3.  **Платформа** — гайды по видам артефактов (Aggregate, UseCase, Repo и др.) — в пакете: `node_modules/dmg-core/docs/guides/`.

## Модули проекта

Проект — монорепозиторий на Bun Workspaces в форме `monorepo` `dmg-core` (D-OS-2): каталог оси — пакет со своим `src/` и `package.json`, между пакетами — только `exports`. Карта осей и пакетов — [docs/guides/architecture/layout.md](./docs/guides/architecture/layout.md).

### Фреймворк
- **dmg-core**, **dmg-ui** (внешние пакеты, свои репо `recode-ak/dmg-core`, `recode-ak/dmg-ui`, D-61): платформа DMG — Def, Ar, Policy, UC/ER/Job, генератор, проверки архитектуры (`node_modules/dmg-core/docs/index.md`); UI на манифестах (`node_modules/dmg-ui/llms.txt`).
- **open-users** (внешний пакет, репо `recode-ak/open-users`, D-OS-25): модуль людей `user`, общий с polis (`node_modules/open-users/docs/guides/connect.md`).
- **open-polis** (внешний пакет, репо `recode-ak/polis`, D-OS-27): модули `polis` и `projects` — полисы и дела (`node_modules/open-polis/docs/guides/connect.md`).

### Платформа приложения (`platform/`)
- **[kernel](./platform/kernel/)** (`@o-scl/kernel`): общее под доменом — `TimeZoneVo`, `LocalZone` (D-OS-3).
- **[domain](./platform/domain/)** (`@o-scl/domain`): чистый синхронный домен всех модулей и их контракты (`@o-scl/domain/<m>/contract`).
- **[ui](./platform/ui/)** (`@o-scl/ui`): описание фронта — набор UI, UI-модули, сторис и экраны без кода (D-OS-7).

### Реализации (`backend/`, `frontend/`)
- **`backend/<m>`** (`@o-scl/be-<m>`, 1:1 с модулем домена; у `user` реализация — в `open-users`): `member`, `wish`, `course`, `stream`, `questionnaire`, `peer-review`, `dossier`.
- **`frontend/<m>/logic`** (`@o-scl/fe-<m>`) — код экранов модуля; **`frontend/<m>/chat`** (`@o-scl/fe-<m>-chat`) — представления мессенджера (D-OS-7); модули — [layout.md](./docs/guides/architecture/layout.md).

### Раннеры (`runners/`)
- **[assembly](./runners/assembly/)** (`@o-scl/assembly`): сборка приложения — `OpenSchoolApp`, резолвер `Caller`, файловые адаптеры, логгер, часы, сведения школы (D-OS-4).
- **[bot](./runners/bot/)** (`@o-scl/bot`): Telegram-бот для студентов и менторов — оболочка канала `dmg-ui` (`src/ui/`): приём апдейтов, точки входа, беседа; домен и экраны живут вне раннера.

### Авторинг контента (`authoring/`)
- **[w3school](./authoring/w3school/)**: Контент курсов и уроков из ресурса W3Schools. Позволяет планировать уроки ведущие на этот ресурс, все данные находятся в папке `output`.
- **[video-summarizer](./authoring/video-summarizer/)**: Утилита для суммаризации видео-контента (экспериментальный).

## Роли пользователей

Кто что может — роли платформы (модератор, автор), роли в школе и участие: [docs/product/about/product.md](./docs/product/about/product.md), «Роли».

## Подготовка к запуску

### Требования
- [Bun](https://bun.sh/) (последняя стабильная версия)
- [pm2](https://pm2.keymetrics.io/) — только для прод-сервера (глобальная установка: `npm install -g pm2`)

### Установка
1. Клонируйте репозиторий:
   ```bash
   git clone <repository-url>
   cd open-school
   ```
2. Установите зависимости:
   ```bash
   bun install
   ```
3. Настройте переменные окружения:
   Создайте файл `.env` в корне проекта:
   ```env
   # ══ Обязательные для бота ══
   BOT_TOKEN=your_telegram_bot_token
   COMMUNITY_GROUP_URL=https://t.me/your_school_group   # ссылка на сообщество
   COMMUNITY_GROUP_ID=-1001234567890                    # id группы сообщества
   STUDENT_GROUP_ID=-1001234567891                      # id группы студентов
   STUDENT_GROUP_INVITE=https://t.me/+invite            # приглашение в группу студентов

   # ══ Опциональные для бота ══
   BOT_MODE=polling              # polling (по умолчанию) или webhook
   WEBHOOK_URL=https://...        # только для webhook
   WEBHOOK_SECRET=…            # обязателен для webhook
   WEBHOOK_PATH=/webhook          # путь webhook (по умолчанию)
   WEBHOOK_PORT=8443              # порт webhook (по умолчанию)
   DB_DIR=./data                  # директория JSON-хранилищ (по умолчанию)
   USERS_URL=http://127.0.0.1:<порт>   # сервис людей open-users; в production обязателен, без него люди — из DB_DIR/users/users.json
   POLIS_URL=http://127.0.0.1:<порт>   # сервис open-polis; в production обязателен, без него полисы — в памяти процесса, пусто
   FEED_URL=http://127.0.0.1:<порт>    # шина: по ней polis сообщает о задачах; в production обязателен, читает её только бот
   ADMIN_TELEGRAM_IDS=123,456     # ID админов для логов в Telegram
   LOGGER_BOT_TOKEN=...           # токен отдельного бота для логов
   OLD_BOT_TOKEN=...              # только прод: старый бот @u7_school_bot, отвечает «переехал» и доставляет уведомления не открывшим новый (runners/moved-bot)
   DEV_TELEGRAM_ID=123456789      # только для разработки

   # ══ API ключи для ИИ ══
   GEMINI_API_KEY=your_gemini_key       # только w3school
   DEEPSEEK_API_KEY=your_deepseek_key   # агент бота и w3school; без ключа бот работает, агент отвечает отказом
   ```
4. Откуда люди и первый модератор. Людей отдаёт модуль `open-users`; откуда он их берёт, решает `USERS_URL`. Роли школы в любом случае лежат в `data/members/members.json`. Для разработки проще фикстуры: `bun run seed:fixtures` и `DB_DIR=./data/fixtures`.

    **С сервисом людей** (`USERS_URL` задан; на проде — всегда). Сервис — отдельный процесс из репозитория `recode-ak/open-users`, на той же машине; команда запуска — в гайде команд того репозитория. Если в окружении есть `HTTP_PROXY`, задай `NO_PROXY=127.0.0.1`.
    1. Подними сервис и впиши его адрес в `USERS_URL` (`.env`, на проде — `.env.production`).
    2. Заведи `data/members/members.json` с пустым списком `[]`.
    3. Запусти бота и напиши ему в личку: он заведёт тебя в сервисе, а в `members.json` появится твоя запись участника.
    4. Останови бота, в этой записи поставь `"roles": ["MODERATOR"]` и запусти снова.

    **Без сервиса** (только разработка и тесты: в production бот без `USERS_URL` не стартует). Нужны два файла; остальных людей бот регистрирует сам, когда они ему напишут.
    `data/users/users.json` — с собой:
    ```json
    [
      {
        "uuid": "550e8400-e29b-41d4-a716-446655440001",
        "name": "Никита",
        "telegramId": 123456789,
        "createdAt": 1778676960000
      }
    ]
    ```
    `data/members/members.json` — его роль; `uuid` тот же, что в первом файле:
    ```json
    [
      {
        "uuid": "550e8400-e29b-41d4-a716-446655440001",
        "roles": ["MODERATOR"],
        "createdAt": 1778676960000
      }
    ]
    ```
    - Замени `uuid` в обоих файлах, `name`, `telegramId` на свои; `createdAt` — миллисекунды UTC (D-16 `dmg-core`), `telegramId` — целое ≥ 1. Лишние поля у человека — отказ.

    **Отказ старта.** Иначе при опечатке в `DB_DIR` бот завёл бы известных людей заново, а без файла участников не отвечал бы никому.
    - Нет файла участников или запись в нём не по схеме — отказ при любом источнике.
    - Без `USERS_URL` — отказ, если файла людей нет, список пуст, запись не по схеме или с лишним полем, номер Telegram или `uuid` у двоих.
    - Записи людей прежнего вида (ключ `roles` или `admin`) без `USERS_URL` — тоже отказ: их принимает сервис людей — [users-move.md](./docs/guides/ops/users-move.md).
    - Файл участников на работавшей установке руками не заводят и не опустошают: пропавший восстанавливают из бэкапа, иначе у всех пропадут роли и личка.

    От имени модератора идут ручные операции и вызовы из CLI.

## Развертывание и работа

### Telegram-бот (`runners/bot`)

#### Запуск бота (dev)
Из корня репозитория:
```bash
bun run runners/bot/src/main.ts
```
Бот запустится в режиме polling (по умолчанию) или webhook (если `BOT_MODE=webhook`).

Бот обслуживает:
- **Гостей** — витрина потоков, карточки, запись на обучение.
- **Студентов** — прохождение шагов, просмотр прогресса.
- **Менторов** — создание и запуск потоков, мониторинг группы.

#### Прод-запуск (pm2)

Прод работает под pm2 (конфиг — `pm2.config.cjs`, приложение `o-school-bot`;
рядом — старый бот `o-school-moved-bot`, `runners/moved-bot`, D-DEBT-38).
Секреты берутся из `.env.production` **в корне репозитория** (те же переменные,
что и в `.env`, включая обязательные `USERS_URL`, `POLIS_URL` и `FEED_URL`; `NODE_ENV=production` pm2 выставляет сам).

```bash
bun run start:prod           # первый запуск (на прод-сервере)
bun run start:prod:restart   # перезапуск после ручных правок
bun run start:prod:stop      # остановка
pm2 logs o-school-bot       # логи
```

Обычно вручную эти команды не нужны — обновление идёт через `scripts/deploy.sh`
(см. «Релизы и деплой» ниже).

#### Релизы и деплой

Версионирование — SemVer, история изменений — [CHANGELOG.md](./CHANGELOG.md).

**Релиз (локально):**
1. Добавь в `CHANGELOG.md` секцию `## [X.Y.Z] — дата`
   (группировка: Added / Changed / Fixed / Migration).
2. Закоммить её и запусти `bash scripts/release.sh X.Y.Z "краткое описание релиза"` —
   скрипт прогонит `bun run check`, поднимет версию в `package.json`,
   поставит аннотированный тег `vX.Y.Z` и запушит его в origin.

**Деплой (на прод-сервере, из корня рабочей копии):**
```bash
bash scripts/deploy.sh X.Y.Z
```
Скрипт: проверит чистоту рабочей копии, тег и невыпущенные коммиты → остановит бота → сделает бэкап
данных (`data/backup/<timestamp>-before-deploy/`, в `meta.txt` — версия ещё
развёрнутого кода) → `git checkout vX.Y.Z` → `bun install --frozen-lockfile` →
запустит по `pm2.config.cjs` (`pm2 delete` до checkout, `start`, `save`; restart по имени
не видит смены точки входа) → покажет статус и хвост логов. После деплоя
отправь боту тестовое сообщение и нажми кнопку старого экрана — диалог должен
продолжиться.

Релиз с миграцией данных — по своему документу выкатки, не скриптом (миграции
идут между checkout и запуском); переезд людей в сервис —
[users-move.md](./docs/guides/ops/users-move.md). Уроки выкатки v0.3.0:
- бот останавливается **до** бэкапа: в `meta.txt` снимка — версия для отката;
- миграция — только при остановленном боте: сухой прогон → сверка → `--write`;
- `bun run` грузит `.env`/`.env.local`, но не `.env.production` — `DB_DIR`
  задавай явно;
- прод стоит в detached HEAD на теге (`deploy.sh` делает `checkout`):
  `git pull` там не работает, только `checkout` тега;
- после смены раскладки workspaces в `node_modules` остаются висячие
  симлинки — лечит `rm -rf node_modules && bun install --frozen-lockfile`.

**Откат:** сначала прочитай, что снять до него, —
[backup.md](./docs/guides/ops/backup.md#правила), затем
`bash scripts/deploy.sh <предыдущая версия> --rollback`. Живые данные остаются
как есть: снимок не восстанавливай, он стёр бы всё, что записано после выкатки
(исключение — там же). Люди уже переехали в сервис — обычный откат запрещён:
[users-move-back.md](./docs/guides/ops/users-move-back.md#откат).

**Бэкап вручную:** `bash scripts/backup.sh planned` — копирует все
JSON-хранилища (включая `data/bot/*` — сессии бота) в
`data/backup/<timestamp>-<reason>/`. С `USERS_URL` людей хранит сервис и бэкапит
он же; в `data/users/` школы — только копия на случай его сбоя. Рантайм-данные (`data/users`, `data/members`,
`data/bot`, `data/backup`) в git не коммитятся.

### Dev-режим с фикстурами

Запуск бота на «реально-виртуальном мире» из e2e-фикстур: потоки,
студенты и менторы — раздельные пользователи. Все роли играешь ты:
подмена личности на входе транспорта, переключение на лету командой
`/persona` в чате бота.

```bash
# DEV_TELEGRAM_ID уже в .env.development (твой Telegram ID)

# Сидирование мира + запуск бота
bun dev:fixtures
```

После запуска:
- мир: потоки во всех статусах (набор/активный/завершённый/архивный),
  курс, кампании отзывов (живая + истёкшие);
- до первого `/persona` ты — сам собой; ментор Потока 2 и остальных потоков —
  `/persona dev`; над сообщением персоне — строка `→ Имя`;
- `/persona` — список персон, `/persona andrey` — переключение
  (Андрей — студент, субъект живой кампании: список адресатов S03);
- проактивы персонам (приглашения кампаний) прилетают в твой чат:
  заверши студента как ментор → приглашение студенту → переключись
  и напиши отзыв;
- посев по умолчанию сеет свежий мир — накопленные живьём отзывы
  не переживают запуск; чтобы продолжить текущий мир с ручными
  правками, запускай с `KEEP_WORLD=1`;
- роли школы: менторы — Dev и Виктор (`mentor2`), организатор — Ольга
  (`/persona school-organizer`), модератор — `/persona admin`.
  Вне production списки школы задаются при запуске
  (`SCHOOL_MENTOR_IDS`, `SCHOOL_ORGANIZER_IDS` — uuid через запятую),
  не заданы — `TEST_SCHOOL`, это люди мира фикстур; в production
  списки только в коде сборки, переменные игнорируются.

Карта ручных путей печатается посевом в консоль.

Для изолированной проверки сценариев по ролям используй тесты бота:
```bash
bun test:bot                        # Все тесты бота (unit + интеграционные + E2E)
bun test runners/bot/tests/learning/ # Интеграционные тесты модулей
bun test runners/bot/tests/e2e/     # Сквозные E2E сценарии
```

#### Тестирование и проверка кода
```bash
bun test           # Запуск всех тестов
bun test:bot       # Тесты бота
bun run lint       # Проверка линтером (Biome)
bun run tslint     # Проверка типов (TSC)
bun run check      # Полная проверка, шаги параллельно и до конца: документация (docs:check, docs:links, docs:gen:check), lock:check, lint, tslint, arch:check, gen:e2e, test
bun run graph      # Граф приложения (домен и UI бота) → .dmg/graph.json; файл в git не попадает
```
