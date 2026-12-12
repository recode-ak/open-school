# Фронт на `dmg-ui` в open-school

**Назначение:** как устроен фронт на `dmg-ui` именно в этом проекте — эталон, оболочка бота, приём апдейтов, понятия и запреты кода. Модель `dmg-ui` (сторис, экран, канал) — в пакете: `node_modules/dmg-ui/llms.txt`; слои фронта и пакеты — D-OS-7 ([decisions.md](../../decisions.md)); раскладка, генератор и новый канал — [naming.md](./naming.md), «Фронт».

---

## 1. Слои и входы

- Описание — `@o-scl/ui`, код модуля — `@o-scl/fe-<m>`, канал — `@o-scl/fe-<m>-<канал>`; ядро платформы для описания — `@o-scl/kernel`. `@o-scl/assembly` в пакетах фронта не импортируется.
- Общий код над доменом двух и более фронт-модулей — `@o-scl/fe-app` (`frontend/app`, слой `fe-app`, D-OS-8): `CardGuard`, `ListPlace`, `Visible`, `LevelTitle`, `CountedNoun`, `ProgramTitle`, `StreamStatusMarks`, `RowLabel`, `PageWindow`, `StudyRecordStates`, `StudyStatus`, `StudyStatusLines`, `ProgressBar`, `ProfilePerson`, `StudyDuration`, `StreamBreakdownLines`, `ProfileAchievements`, `ProfileWindows`, `ContactNick` (правило ника допустимого вида), `ReviewCardOf` и `ReviewFeed` (одна сборка карточки отзыва и лента отзывов — профиль, школа, отзывы потока); помощники тестов школы — только вход `@o-scl/fe-app/testing` (`campaignOf`, `movedTo`, ARC-15); подставное чтение `ReadStub` и пустой реестр чужого модуля `ForeignCodes` — из `dmg-ui/testing` (D-UI-172). Обратного импорта нет: `fe-app` не знает модулей и каналов (UI-29…31); исключение — слова чата `RowLabel`, `StudyStatusLines`, `ProgressBar` и `StudyDuration` (время на шагах словами — история студента и карточка студента); общие для двух модулей, D-OS-8.
- Домен фронт видит только через входы пакета `@o-scl/domain`: корень, `<m>/contract`; в тестах — ещё `<m>/testing` (`exports` в `platform/domain/package.json`).
- Разрешённые npm-пакеты по слоям — `overrides` в `biome.json`; места слоёв — секция `layers` `.dmg/config.json`.

## 2. Эталон — UI-модуль `school`

- Описание — `platform/ui/src/school/`: `school.ui-module.ts`, `explore-school/explore-school.story.ts`, `explore-school/school-*.screen.ts`.
- Код — `frontend/school/logic/src`: `school-codes.ts`, `explore-school/school-*.scode.ts`.
- Канал — `frontend/school/chat/src`: `school-chat.views.ts`, `explore-school/school-*.view.ts`.
- Сторис `explore-school` — хаб и три экрана («Инфо», «Отзывы», «Сообщество»): почему это экраны, а не сторис, — [school.md](../../../platform/ui/docs/school.md) § 3.

## 3. Оболочка бота

- Каталог — `runners/bot/src/ui/`: `open-school-bot.ui-app.ts`, `open-school-bot.graph.ts` (`OpenSchoolBotGraph`), `open-school-bot-codes.ts`, `open-school-bot-views.ts`. Вход графа проекта — `scripts/open-school.graph.ts` (`bun run graph`).
- Сигналы сообщества — `open-school-student-group.community.ts`; действие сигнала — UC от имени системы (его пишут роли домена).
- Ссылки на экраны (`/link`, `/start <код>`) — `FileLinkStore` (`ui/file-link-store.ts`) за портом `LinkStore` пакета; каталог `${DB_DIR}/links/open-school-bot` (`OPEN_SCHOOL_BOT_LINKS`), файл `<код>.json` с адресом. Код — имя файла, поэтому формат (`LINK_CODE`) проверяет и хранилище; запись — временный файл и `rename`. Предела и срока нет: в хранилище попадает только адрес экрана, который домен человеку открыл (D-UI-132), — сотни записей. Пересмотр — экран со свободным параметром (поиск, текст).
- Тесты оболочки — `runners/bot/tests/` (вне зон `NM-01`).

## 4. Приём апдейтов

- Старый механизм UI и мост перехода сняты (2026-12-07, трек `questionnaire-redesign`): весь бот — на `dmg-ui`.
- Дверь всех апдейтов — `UpdateDispatcher` (`ui/update-dispatcher.ts`), его ставят `main.ts` и тестовый мир `BotWorld` одним `install(bot, spec)`. Порядок в слоте очереди чата (`ChatQueues`, ключ — `UpdateKeys.chat`): на стенде dev — команды панели (`/persona`, `/clock`), затем подмена автора персоной (только личные апдейты); `/log_level` — по автору после подмены; затем `OpenSchoolBot.receive`. Зависимости из `infra` и `scripts` приходят портами (`UpdateDispatcherSpec`): канал `ui/` их не импортирует (D-OS-7).
- `OpenSchoolBot.receive`: заглушка старых кнопок `StaleButtons` (нажатие в личном чате с `callback_data`, где есть `:`, — формат кодов старого механизма; ссылки беседы — `[a-z0-9]`) → «Кнопка устарела.» и вход `/start` (меню); затем личное обращение `TelegramGuests` (регистрация незнакомого, сверка ника и признака личного канала), сторож группы студентов `StudentGroupGuard` (заявка и прямое вступление без аккаунта — отклонить или убрать и сообщить; `false` — апдейт дальше не идёт) и приём беседой. Тексты сторожа — строки оболочки: у человека без аккаунта нет события домена (D-DEBT-21). Адресатов-организаторов оболочка спрашивает вызовом `stream.listSchoolOrganizers` от системы (`SchoolOrganizers`), ребра в графе нет. Данные старой кнопки не читаются и не пишутся в лог.
- `/start` (любые аргументы, `@бот`), команды точек входа, `/help`, `/cancel`, `/back`, `/link`, события группы студентов — беседе и сообществу `dmg-ui` без своих правил «чей апдейт».

## 5. Понятия и запреты кода

- Дата и время — `LocalZone` по зоне места (D-90); тексты — `TextBuilder`, без `MdText`; примеры вместо спеки — D-80.
- Данные приложения (сведения школы) — в конструктор кода через `<M>Codes.of(facts)`; тип данных сборки — в `logic` ([naming.md](./naming.md), «Фронт»).
- Запреты кода фронта (`UiCodeScanner`, `scripts/ui-code-scanner.ts`, в `arch:check`): `MdText`, `init(resolve)`, поля с `!:`, `AsyncLocalStorage` — данные и контекст идут в конструктор и параметром.

## 6. Ревью среза UI

Ревью и гейт среза UI — навык слоя `node_modules/dmg-ui/docs/guides/layer-review.md` § 5–6. В open-school «глазами» — ещё принципы пути [docs/product/about/ux.md](../../product/about/ux.md); вход графа проекта — `scripts/open-school.graph.ts`.
