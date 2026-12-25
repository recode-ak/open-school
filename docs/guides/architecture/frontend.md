# Фронт на `dmg-ui` в open-school

**Назначение:** как устроен фронт на `dmg-ui` именно в этом проекте — эталон, оболочка бота, приём апдейтов, понятия и запреты кода. Как устроен сам слой — описание, реализации модулей, оболочка канала — концепция пакета `node_modules/dmg-ui/docs/concepts/frontend-layers.md`; модель (набор UI, сторис, экран, уведомление) — `node_modules/dmg-ui/docs/guides/story-screen-notification.md`, вход — `node_modules/dmg-ui/llms.txt`; решения проекта о манифестах UI — D-26, D-79, D-80; слои фронта и пакеты — D-OS-7 ([decisions.md](../../decisions.md)); раскладка, генератор и новый канал — [naming.md](./naming.md), «Фронт».

---

## 1. Слои и входы

- Описание — `@o-scl/ui`, код модуля — `@o-scl/fe-<m>`, канал — `@o-scl/fe-<m>-<канал>`; ядро платформы для описания — `@o-scl/kernel`. `@o-scl/assembly` в пакетах фронта не импортируется.
- Общий код над доменом двух и более фронт-модулей — `@o-scl/fe-app` (`frontend/app`, слой `fe-app`, D-OS-8): что уже есть — вход пакета `frontend/app/src/index.ts`, новый общий класс сверяешь с ним; помощники тестов школы — только вход `@o-scl/fe-app/testing` (`campaignOf`, `movedTo`, `TaskCaseHost` — хозяин места «вид задачи» «Моих задач» для теста вклада, [ui-module.md](ui-module.md) § 3; ARC-15); подставное чтение `ReadStub` и пустой реестр чужого модуля `ForeignCodes` — из `dmg-ui/testing` (D-UI-172). Обратного импорта нет: `fe-app` не знает модулей и каналов (UI-29…31); исключения — `TaskCaseHost` во входе `testing` (знает описание модуля задач: одна сборка хозяина вместо копии у каждого владельца вклада) и слова чата `RowLabel`, `StudyStatusLines`, `ProgressBar` и `StudyDuration` (время на шагах словами — история студента и карточка студента); общие для двух модулей, D-OS-8.
- Общее выносится при втором потребителе, а не заранее: форму общего видно только по двум случаям. Текст или кирпич представления, нужный второму модулю, берётся из `public.ts` модуля-владельца (D-UI-120 `dmg-ui`, `node_modules/dmg-ui/docs/guides/shared-brick.md`), а не копируется: копию текста ловит `arch:check` (D-OS-20, [rules.md](./rules.md)), копию кирпича — только ревью.
- Домен фронт видит только через входы пакета `@o-scl/domain`: корень, `<m>/contract`; в тестах — ещё `<m>/testing` (`exports` в `platform/domain/package.json`).
- Разрешённые npm-пакеты по слоям — `overrides` в `biome.json`; места слоёв — секция `layers` `.dmg/config.json`.

## 2. Эталон — UI-модуль `school`

- Набор UI — `platform/ui/src/open-school-ui.set.ts`; UI-модули школы названы по целям и ролям человека: `learning`, `mentoring`, `school`.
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

- Дверь всех апдейтов — `UpdateDispatcher` (`ui/update-dispatcher.ts`), его ставят `main.ts` и узел тестового мира `OpenSchoolNode` одним `install(bot, spec)`. Порядок в слоте очереди чата (`ChatQueues`, ключ — `UpdateKeys.chat`): на стенде dev-режим одним `receive` — ответ своей команды (`/persona`, `/clock`), апдейт от персоны или отказ (чужой апдейт от имени персоны, и в группе); `/log_level` — по автору принятого апдейта; затем `OpenSchoolBot.receive`. Зависимости из `infra` и `scripts` приходят портами (`UpdateDispatcherSpec`): канал `ui/` их не импортирует (D-OS-7).
- `OpenSchoolBot.receive`: заглушка кнопок прежних сообщений `StaleButtons` (нажатие в личном чате с `callback_data`, где есть `:`, — таких кодов беседа не выдаёт: её ссылки — `[a-z0-9]`) → «Кнопка устарела.» и вход `/start` (меню); затем личное обращение `TelegramGuests` (регистрация незнакомого, сверка ника и признака личного канала; сервис людей молчит, а в копии человека нет — ответ «попробуй через пару минут», апдейт дальше не идёт), сторож группы студентов `StudentGroupGuard` (заявка и прямое вступление без аккаунта — отклонить или убрать и сообщить; без аккаунта — и тот, кого сервис людей знает, но боту школы он не писал: нет записи участника; человек недоступен — его не трогают; `false` — апдейт дальше не идёт) и приём беседой. Тексты сторожа — строки оболочки: у человека без аккаунта нет события домена (D-DEBT-21). Адресатов-организаторов оболочка спрашивает вызовом `stream.listSchoolOrganizers` от системы (`SchoolOrganizers`), ребра в графе нет. Данные такой кнопки не читаются и не пишутся в лог.
- **Слот очереди чата занят до передачи апдейта беседе, а не до конца ответа** (`OpenSchoolBot.receive` зовёт `handed`): долгий ответ не держит ни другие чаты, ни вебхук, ни отметку прихода следующего нажатия. После передачи порядок держат очереди пакета — по собеседнику и по группе. Команды стенда и `/log_level` начатого ответа не ждут; персона вписана в апдейт до передачи, поэтому `/persona` его адресата не меняет. Конец всего принятого, личного и группового, — `UpdateDispatcher.settled()`, сколько не закончено — `pending`: счёт один (`UpdatesInFlight`), с входа в диспетчер, поэтому апдейт, ждущий очереди чата, остановка тоже видит.
- **«Печатает…»** при долгом ответе шлёт и повторяет пакет: ему нужен только `sendChatAction` в `GrammyBotApi`. Своего таймера в оболочке нет.
- **Остановка** — `BotShutdown` (`infra/`): закрыть приём → задания → начатые обработки → беседы → выход; общий срок и что видно в логе — [release.md](../ops/release.md).
- `/start` (любые аргументы, `@бот`), команды точек входа, `/help`, `/cancel`, `/back`, `/link`, события группы студентов — беседе и сообществу `dmg-ui` без своих правил «чей апдейт».

## 5. Понятия и запреты кода

- Дата и время — `LocalZone` по зоне места (D-90); тексты — `TextBuilder`; примеры вместо спеки — D-80.
- Данные приложения (сведения школы) — в конструктор кода через `<M>Codes.of(facts)`; тип данных сборки — в `logic` ([naming.md](./naming.md), «Фронт»).
- Запреты кода фронта (`UiCodeScanner`, `scripts/ui-code-scanner.ts`, в `arch:check`): поля с `!:`, `AsyncLocalStorage` — данные и контекст идут в конструктор и параметром.

## 6. Ревью среза UI

Ревью и гейт среза UI — навык слоя `node_modules/dmg-ui/docs/guides/layer-review.md` § 5–6. В open-school «глазами» — ещё дополнения школы к принципам пути: [общее](../../product/path-principles.md) и [беседа](../../product/path-principles-chat.md); вход графа проекта — `scripts/open-school.graph.ts`.
