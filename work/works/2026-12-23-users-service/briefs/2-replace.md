# Бриф Ф2. Замена

Проба — на `v0.2.0` и `a68a92b78` со слитой `users-move`; ставим **`v0.3.1`**: лишние поля в файле людей — отказ чтения, битая копия — отказ сборки, код отказа `Visitors` — в `cause.code`.

## 1. Цель и режим

Людей отдаёт пакет `open-users`; источник — `USERS_URL` или файл каталога. **Поведение сохраняется** ([spec](../spec.md) § 2): изменившийся снимок — находка.

## 2. Проба

| Вопрос | Ответ |
|---|---|
| `tsc` | домен, бэкенд, фронт, `platform/ui` — без правок |
| `arch:check` | UI-11, UI-12, ARC-02, ARC-06, ARC-14, `MAN-*` — 0 |
| бот на `{ people: [], file }` | сквозные тесты зелёные; процесс на `data/fixtures` прошёл стража и сборку, `users.json` прежний |
| `Visitors` | подходит с явным `Visitors<OpenSchoolSubject>`; пять регистраций разом — один человек |
| production на файле | исключение сборки |
| двойники номера, uuid | `SERVER_INTERNAL` на чтении |
| прежний вид; файла нет | `v0.2.0` стёр роли и личку у всех, `v0.3.1` файл не читает; пустой каталог заводит заново |
| `bun test` | 7755 зелёных, 10 красных (§ 7); снимки прежние |

## 3. Границы

Пути сборки — от `runners/assembly/src/`, бота — от `runners/bot/`.

| Файлы | Что |
|---|---|
| `package.json` домена, сборки, бота; `bun.lock` | `open-users` по тегу `v0.3.1`; из сборки убрать `@o-scl/be-user` |
| `biome.json` | `"!open-users"` в обе секции домена |
| `platform/domain/src/user/` | удалить всё, кроме `contract.ts`: `export * from 'open-users';` |
| `backend/user/` | удалить; `old-user-record.ts` с тестом **перенести** в `infra/` |
| `users-source.ts`, `school-people.ts` | новые |
| `open-school-app.ts`, `.types.ts` | `users(env.users)` вместо фабрики и репозитория |
| `data-layout.ts`, `index.ts` | `USERS_COPY_FILE`; экспорт нового |
| `infra/data-dir-{audit,guard}.ts` | источник, двойники |
| `open-school-caller-resolver.ts` | `subjectOf` — открытый; `recognize` и `.types.ts` удалить |
| `src/config.ts`, `src/main.ts` | `USERS_URL`; источник — до стража |
| `src/ui/telegram-guests.ts`, `.types.ts` | на `Visitors` |
| `tests/worlds/types.ts` | `WorldUser` |
| `scripts/`: `_app`, `call-app`, `data-audit`, `lapse-preview`, `pause-preview`, `test-preload` | источник |
| `runners/moved-bot/`: `scripts/broadcast.ts`, `src/moved-audience*.ts` | кому слать |
| `testing/test-open-school-app.ts` и 10 тестов с `OpenSchoolAppEnv` (назовёт `tsc`) | поле `users` |

**Вне фазы:** ответ Н-2, `Result` у резолвера, посев участников (Ф3); `scripts/users-move*`, `backup.sh`, `users-move.md`, `verified-copy.md` (т54).

## 4. Что берём готовым

`open-users/connect`: `users`, `Visitors`, `UsersSource`.

## 5. Контракты

**`usersSource(dbDir, url, copy?)`** → `UsersSource`; функция: выбор без состояния.
- `url: string | undefined` обязателен в подписи: забыть нельзя.
- Нет или пусто — `{ people: [], file }` на `DATA_FILES.user` (он остаётся); есть — `{ url, app: 'open-school', copy? }`.
- Не `http(s)` — исключение с именем `USERS_URL`: одно правило на бота, скрипты и рассылку.

**`USERS_COPY_FILE`** = `users/users-copy.json` — копия бота. **`OpenSchoolAppEnv.users`** — обязательное поле.

**`SchoolPeople`** — люди для скриптов без записи в каталог (`OpenSchoolApp` пишет `oplog`).
- `new SchoolPeople(source, mode)`; `byIds(uuids)` → `{ users, unavailable }`; отказ — исключение с кодом, без данных людей.
- Берут превью, рассылка и `copy` т54.

**`DataDirGuard(dbDir, mode, source)`, `DataDirAudit(dbDir, source)`**
- Без адреса: файла людей нет, он пуст, прежнего вида или с двойниками — отказ. С адресом файл не читается и не требуется.
- Находка `twins`: поле и индексы двух записей, **без значения номера**; лишнее поле — `invalid`. Есть прежний вид — ни того, ни другого не ищем.
- Файла людей нет, рядом `users-v0.31.0.json` — отказ ведёт на «Где мы» `users-move.md`, а не к снимку.
- «Нет файла людей» у обоих называет `DB_DIR` и `USERS_URL`. Участники и `world.json` — как сейчас.

**Бот.** `BotConfig.usersUrl`; production без него — отказ `loadConfig` с именем переменной. `main.ts`: `loadConfig` → `usersSource` с копией → страж → остальное.

**`TelegramGuests`.** `callers` — только `subjectOf`. `visitors.byTelegram(…, { register: contact.registers })`, затем личка от имени человека. Не узнан — `error` с кодом (ответ — Ф3).
- **Повтор `VERSION_CONFLICT` удалить:** пакет повторяет сам.
- Ник сверяет система от имени человека.
- Прочий отказ — исключение пакета, код — в журнал.

**`resolveByTelegramId`** — своим `getUserByTelegramId`: ник не трогает.

**`WorldUser`** = `StateOf<(typeof UserModuleDef)['aggregates'][0]>`.

**Скрипты.** `USERS_URL` читает точка входа, класс получает источник параметром; копии нет.
- Превью: страж (`development`) до чтения; отказ — сообщение и код 1.
- `_app.ts`: «не найден» — без пути к `users.json`.
- `broadcast.ts`: кому — участники, номера — `SchoolPeople`. Сервис молчит — исключение, рассылка не начата; кого сервис не знает — числом. `--send` без адреса отвергает пакет.
- `test-preload.ts` удаляет `USERS_URL` из окружения: тесты не ходят к сервису.

## 6. Случаи

| # | Случай | Где |
|---|---|---|
| 1 | нет, пусто, `http`, `https`, с копией — источник; не адрес, `ftp:` — отказ с именем переменной | `users-source` |
| 2 | с файла: известный и неизвестный, каталог прежний, `oplog` нет; закрытый порт — исключение; production на файле — отказ | `school-people` |
| 3 | двойники номера; uuid — находка без номера; с прежним видом — только `old` | `data-dir-audit` |
| 4 | с адресом: файла людей нет, лежит прежний — годен; нет участников — отказ | там же, `data-dir-guard` |
| 5 | без адреса: «нет файла» называет `USERS_URL`; двойники — отказ | `data-dir-guard` |
| 6 | production без `USERS_URL` — отказ, с ним — `usersUrl` | `config` |
| 7 | два обращения новичка разом — одна запись | `telegram-guests` |
| 8 | поиск по номеру: `syncNick` не вызван (зелёный и до кода) | резолвер |
| 9 | процесс бота: production без адреса, негодный адрес, двойники — отказ, каталог прежний | `start-refusal` |
| 10 | прежний вид; нет файла людей — отказ обоих превью | их тесты |
| 11 | `data-audit` без файла людей: с адресом — код 0, без — код 1 и имя переменной | процессом |
| 12 | рассылка: участник без человека — в числе; закрытый порт — код 1, адресатов нет | `broadcast` |

**Не повторяем** имя, пояс, копию, паузу: их держит пакет. Сервис с копией — К-6, Ф3.

**Мутации** — да, защита данных: `infra/data-dir-*`, `users-source`, `school-people`.

## 7. Покраснеют по делу

| Тест | Что делать |
|---|---|
| `open-school-app.school`, «поле `mentors`» | источник — адрес |
| `config`, 3 случая production; `start-refusal`, «тестовый мир» | `USERS_URL` в окружение |
| `telegram-guests`: два `VERSION_CONFLICT` | удалить; взамен — случай 7 |
| там же: «иной отказ» | остаётся: код — из `cause` |
| там же: `syncNick` «от имени человека», 2 | человек — `caller.subject()` |
| резолвер, `recognize`, 4 | удалить: есть `resolveByTelegramId` |
| `moved-audience`, «записи участника нет — адресат» | удалить: люди приходят по участникам |
| `open-school-app.{member,subject}`, запись прежнего вида | пакет её не читает: один случай «отказ, файл цел» |

Тесты `backend/user` и домена `user` уходят с кодом; в сдаче — «что защищал → где покрыто».

## 8. Критерии приёмки

- К-1, К-2, К-4 spec; случаи § 6; гейт зелёный.
- Пусто: `git grep -nE "be-user|backend/user|user/testing|UserJsonRepo|recognize\(" -- ':!work' ':!docs/state' ':!CHANGELOG.md' ':!data' ':!authoring' ':!docs/decisions.md'`.
- Правила: ARC-02, ARC-09, ARC-12, ARC-14, CODE-02.

## 9. Документы

Поиск — командой § 8 и `git grep -nE "users\.json|UserAr\b|UserState|user-name|DataDirGuard|[gG]etTelegram(Addresses|Nicks)" -- docs platform README.md runners`.

| Где | Что |
|---|---|
| `platform/domain/docs/user.md`, `member.md` | модуль внешний, ссылки — на договор пакета; ник сверяет `Visitors` |
| `docs/guides/architecture/layout.md`, `naming.md`; `docs/product/about/tech-stack.md` | пакет и подъём тега; образец `testing.ts` — `wish` |
| `docs/guides/ops/release.md`, `data.md`, `commands.md` | отказы: нет адреса, негодный, двойники; `USERS_URL` у скриптов; предупреждение § 10 |
| `README.md` | `USERS_URL`; первый модератор на сервисе: `[]` в `members.json`, написать боту, роль — в появившуюся запись |
| `runners/moved-bot/README.md`, JSDoc | источник людей |
| `discussion.md`, DISC-OS-68 | путь к `user.state.ts` |
| `docs/decisions.md` | `D-OS-25`: внешний модуль, `USERS_URL` или файл, страж раньше источника, журнал операций `user` ведёт сервис. D-OS-24: вид человека один, `recognize` нет. Строка 75: номер — `getUsersByIds` |
| `lint-fixtures/…/m/arc-02.ts.txt`; `CHANGELOG.md` | `@o-scl/be-member`; `USERS_URL` обязателен в production |

## 10. Данные и риски

- **Формат записи прежний** (план, § 1); тесты — во временном каталоге.
- **Вход без стража** на пустом месте заводит людей заново, на прежнем виде никого не узнаёт. Входы: `main.ts`, `_app.ts`, `call-app.ts`, оба превью, `broadcast.ts`.
- **`dmg-core call` с `USERS_URL` на копии каталога правит живых людей.**
- **До посева Ф3** рассылка на тестовом мире видит только участников.

## 11. Комнаты

1. **Opus, по одному случаю:** весь код § 3, поле `users` в тестах, случаи 1–8, 10, 12 с их тестами § 7, места C-DEBT-123, `docs:gen`. На выходе красные только `docs:check`, `docs:links`, `start-refusal`.
2. **Sonnet, пачкой:** случаи 9 и 11, `start-refusal`, документы § 9, гейт.

Ревью — отдельно (Opus).

## 12. Решено без человека

- **Класс источника** → функция; класс — только чтение для скриптов. Переиграть — свернуть.
- **Где разбирать адрес** → `usersSource`: отказ нужен и скриптам; в `config.ts` — обязательность. Переиграть — схемой там.

## 13. Вердикты

- tech-lead: согласен — файлы и красные тесты из пробы.
- architect: согласен — `open-users/connect` видят только сборка и бот.
- data-keeper: согласен — страж на шести входах, номера в отказах нет.
- test-designer: согласен — у К-1, К-2, К-4 есть случаи.

## 14. Сдача

### Комната 1

Готово: код § 3, случаи 1–8, 10, 12 с тестами § 7, места C-DEBT-123, `docs/state/`. Пакет — `v0.3.1`. Коммиты: `16d865eb3`, `164741995`, `eb628595b`, `fb5cd6f96` и этот.

**Отступления:**
- Случаи 10 и 12 сделаны здесь, а не в комнате 2: их поведение новое, тест — раньше кода.
- `v0.3.1` не читает запись с лишним полем. Поэтому аудит находит у людей и лишние поля: иначе бот поднялся бы и никого не узнавал.
- `open-school-app.subject.test.ts` (П-2): удалён человек «роль MENTOR только в записи» и его пять строк — такую запись больше не прочесть. Остальные ожидания прежние.
- Превью и `call-app` получают адрес строкой, источник строят сами: у корневых скриптов нет зависимости от `open-users`.
- `test-preload.ts` проверен запуском с `USERS_URL`, своего теста нет.

**Красный до кода:** `users-source`, `school-people` — нет файла; аудит и страж — 12 (нет находок, источник не принимается, нет слов об адресе); `config` — 3; превью — 4 (нет стража); рассылка — 2 новых; `telegram-guests` — 20, `callers.subjectOf` ещё нет. Случай 8 зелёный сразу.

**Проверки:** `tsc` 0, `biome`, `arch:check`, `docs gen --check`, `lock:check` — зелёные. Полный `bun test` — красный один: `start-refusal`, «тестовый мир в production». `docs:check` — 2, `docs:links` — 5: `user.md`, `naming.md`, `discussion.md`. Снимки прежние. Скрипт `users-move` собирается, его тесты зелёные. `gen:e2e` не запущен — гейт комнаты 2.

**Пробелы:** мутации — [отчёт](../mutations.md): 99, выжило 20; 2 по делу закрыты тестом, 18 — шум.

| Удалён | Где покрыто |
|---|---|
| `backend/user`: операции, гонка записи; домен `user`: имя, состояние, агрегат | тесты в репо `open-users`; отдельных файлов там шесть, `get-user-by-telegram-id`, `get-users-by-ids`, `rename-user`, `set-time-zone` и `sync-nick` держат `user.module.test.ts` и `user.ar.test.ts` |
| «рядом с прежней записью не пишет», «читается, но прав не даёт» | `open-school-app.member`: отказ, файл цел; страж на входах |
| `telegram-guests`, `VERSION_CONFLICT`, 2 | повтор — у пакета; здесь — случай 7 |
| резолвер, `recognize`, 4 | `resolveByTelegramId`; ник — `telegram-guests` |
| `moved-audience`, «записи участника нет» | `broadcast`: человек без записи участника не в счёт |

**Комнате 2:**
1. `start-refusal`: `USERS_URL` в «тестовый мир»; случай 9 — у отказов по адресу текст свой, не «Каталог данных не готов».
2. Случай 11.
3. Документы § 9 и `lint-fixtures`. C-DEBT-123 готов. В `release.md` — ещё строки «лишние поля» и «прежний файл отложен».
4. Команда § 8 находит `scripts/agent-gate.test.ts`: там пути — данные теста, не трогать.
5. Гейт фазы.

### Комната 2

Готово: пять пунктов передачи, случаи 9 и 11, документы § 9, `D-OS-25`, D-DEBT-61. Коммиты: `5b31d187d`, `d46a62a38` и этот.

**Проверки:** `bun run scripts/agent-gate.ts` — зелёный, все девять шагов; `bun run test` — 7793 зелёных, 0 красных, снимки прежние. Случаи 9 и 11 зелёные сразу: код — комнаты 1.

**Отступления:**
- `scripts/gen-e2e.e2e.ts`: `open-users` среди внешних пакетов среза — без него `gen:e2e` был красным (`Cannot find package 'open-users'`).
- `CHANGELOG.md` не правлен: секцию версии пишет выпуск (`docs/product/processes/release.md`, «Состав»). `USERS_URL` — строкой в «Ждёт выпуска» `release-check.md`.
- Сверх § 9: `member.md`, `wish.md`, `product.md`, `backup.md` («Один файл участников»: `data:audit` с `.env.production`, иначе после переезда он красный и бот не поднимается этой командой).

**Команда § 8** находит только `scripts/agent-gate.test.ts` — данные теста.

**Пробелы:** порядок «первый модератор на сервисе» из `README.md` живьём не пройден — сервиса нет (К-7, Ф3).

**Менеджеру:**
- С `USERS_URL` школа файл людей не читает, поэтому на прежних записях отказывает не по ним, а по отсутствию `members.json`. Формулировки `users-move.md` («Где мы») и причина C-DEBT-123 этого не различают.
- `scripts/backup.sh --prune` называет источником `data/users/users.json` — после переезда его нет (внесено в D-DEBT-61, поведение не проверено).
