# Бриф Ф4. Участник Open School: хранение

Места и пробы — на `59b74fed6`. Поиски повтори: не сошлось — возврат tech-lead'у.

## 1. Цель и режим

Роль автора и личка бота — в `members/members.json`, в `users.json` — только `admin`. На прежних записях новый код читает, но не пишет и не стартует. Поведение сохраняется; выпуск — с Ф5.

## 2. Границы

Узел — [user](../../../../docs/state/open-school/user/index.md) и `member`. Хвост `X`: `':!docs/state' ':!work' ':!CHANGELOG.md' ':!authoring' ':!data'`.

| Признак | Команда | Найдено |
|---|---|---|
| А. роли | `git grep -nE "roles: \|\.roles\b\|'roles'\|hasRole\|UserRole\|SUBSCRIBER\|'GUEST'" -- '*.ts' X` | 185 строк, 67 файлов; чужое — `schoolRoles`, `test-audit` |
| Б. личка | `git grep -nE '[dD]irectChannel' -- '*.ts' X` | 131, 29 файлов |
| В. команда лички | `git grep -l SetDirectChannelUcDef -- frontend runners scripts` | код — `telegram-guests.ts`; 4 теста |
| Г. выдача ролей | `git grep -lE '([aA]dd\|[rR]emove)Role(To\|From)User' -- X` | вне `user` — `discussion.md` |
| Д. сканер | `git grep -lE 'MentorRoleScanner\|mentor-role-scanner' -- X` | 6 файлов |
| Е. документы | `git grep -lE 'GUEST\|SUBSCRIBER\|рол[ьи] записи\|directChannel' -- '*.md' X` | 8 файлов |

`version` и `updatedAt` из ответа `user` читают только шесть тестов (проба `tsc`). **Вне фазы:** `UserSplit` и скрипт — Ф5.

## 3. Что уже есть

`gen aggregate member.member` и `gen uc` работают (проба): сборка — руками, событие `created` убрать. Образцы: `getTelegramNicks`, `TelegramNicks`, `start-refusal.test.ts`; `fetch` — `use-case.md` пакета, § 3.

## 4. Контракты

**`MemberAr`:** uuid записи — uuid человека; `roles` — список из `AUTHOR`, пустой допустим; `directChannel?` — `open`, `blocked`. «Закрыта — только `blocked`» — один класс `DirectChannel` (`isClosed()`), его зовут `MemberAr` и субъект: статику в агрегате запрещает DOM-19. `MemberView` — uuid, `roles`, `directChannel`.

| Операция `member` | Кому | Поведение |
|---|---|---|
| `setDirectChannel` | человек, `allowAll` | о себе; записи нет — заводит; выход `{}` |
| `grantRole`, `revokeRole` | `canManageRoles` — администратор | `{ userId, role }` → `MemberView`; человека сверяет `user.getUser` в `fetch`; снятие без записи не заводит её |
| `getMember` | система | `{ uuid }` → `MemberView`; нет — `MEMBER_NOT_FOUND` |
| `listClosedChannels` | человек, `visible`, `allowAll` | `{ userIds }` до 100 → `{ userIds }` закрытых в порядке входа |

**`MemberJsonRepo`** — `DATA_FILES.member`; `findById`, `findByIds`.

**`user`:** `admin?: true`; `roles`, `directChannel`, фильтр `role` уходят. `UserView` — uuid, имя, источник, дата регистрации, пояс, `admin`; `UserPublicView` — без лички. `grantAdmin`, `revokeAdmin`: `{ userId }` → `UserView`, право `canManageAdmins`. `USER_NOT_FOUND` — только с uuid; с номером — новая `USER_TELEGRAM_NOT_FOUND`, лишь у `getUserByTelegramId`, резолверу — «гость».

**Субъект:** `of({ account, member?, school })`; помощник тестов прежний. В резолвере `MEMBER_NOT_FOUND` — без роли, иной отказ — исключение.

**`OldUserRecord`** (`backend/user/src/infra/`, вход пакета): ключ `roles` в сырой строке; `is(row)`, `count(rows)`. Есть такая — `UserJsonRepo.write` бросает, но не `VersionConflict`.

**Годность каталога — правило одно, в `DataDirAudit`;** страж переводит его первую находку в отказ. Обязательные файлы, `user` и `member`, — списком рядом с `DATA_FILES`. Виды находок:

| Вид | Отказ стража |
|---|---|
| нет файла: людей, участников — разные тексты | путь, `backup.md` или `README.md` |
| не читается, не по схеме, людей ноль (участников — можно) | как сейчас |
| прежние записи — раньше «нет участников» | сколько; предпросмотр `bun run scripts/user-split.ts`; `rollout.md` (путь одной константой); без `--apply` |

Сверх аудита в `production` страж отказывает при `world.json` — его пишет посев мира. Режим — аргументом.

**Входы** зовут стража до сборки: первое чтение заводит каталог с логом (проба). `main.ts` — есть, добавить режим; `broadcast.ts` — сразу после `dbDir`, с `--send` — как `production`; `ScriptApp.create` — ещё требует `isAdmin()`; `call-app.ts` — фабрика `async`, пакет допускает.

**Нет файла участников, а люди есть — отказ.** Первое сообщение завело бы файл с одной записью (проба), и следующий старт потери не увидел бы. Законного случая нет: пустой каталог отсекает файл людей; `[]` при установке велит завести `README.md`, посев и перенос пишут его всегда; «личка не прошла» — при старте был.

**`TelegramGuests`:** после регистрации — `callers.resolve(<uuid ответа>)` и сверка лички, как у знакомого; отказ — `warn`.

**`ClosedChannels`** (`frontend/app`), как `TelegramNicks`: `read`, `has(userId)`; отказ — ни у кого. Без профиля пометки нет.

## 5. Сохраняемое поведение

Права, тексты, адресаты; записи нет — писать можно. На обращение — по одному чтению `user` и `member`.

## 6. Случаи

**Красные до кода:**

1. Права насквозь: запись `roles: ['ADMIN','AUTHOR']` — тело шага, черновик, `listUsers` — `ACCESS_DENIED`; сейчас успех.
2. `user.json-repo.test.ts`: рядом прежняя — правка и новая отвергнуты, файл байт в байт.
3. `data-dir-audit.test.ts`: каждый вид — ошибка; необязательного файла нет — не ошибка. `data-dir-guard.test.ts`: текст каждого вида, каталог цел; `world.json` — отказ только в `production`.
4. Входы на прежних записях и без файла участников: `main.ts`, `broadcast.ts --send` — процессом (до `getMe`); `callApp`, `ScriptApp.create` — исключение. `NUR_UUID` не администратор — отказ.
5. `telegram-outside.test.ts`: номер в `payload` ошибок — только у `getUserByTelegramId`; сейчас у десяти операций.

**Красные отсутствием кода:**

6. `member.ar.test.ts`, `RepoContract`; операции: первая запись, повтор без записи; закрытые — порядок, 100 и 101; отказ в праве — `getUser` не вызван; снятие без записи — файла нет.
7. Доступ насквозь: 4 операции × администратор, автор, ментор, организатор, обычный, гость (`UNAUTHORIZED`) и каждый не-администратор — себе. `grantRole`, `revokeRole` с неизвестным uuid: администратору — `USER_NOT_FOUND`, прочим — отказ в праве.
8. Резолвер: оба отказа `getMember`.
9. `telegram-guests.test.ts`: новичок — две команды, вторая от него; вторая отказала — человек есть, `warn`, следующее сообщение допишет.
10. Экраны: отказ чтения — `ready` без пометки; закрыт без профиля — `false`; людей не читает — вызова нет; из двоих — у своего.
11. `MovedAudience`: личка из `members` по uuid, `blocked` — пропуск; записи нет — адресат.

**Зелёные до и после:** 42 случая `open-school-app.subject.test.ts` — меняется только посев; «роль MENTOR только в записи» остаётся прежней записью, поэтому 1 и 7 — на своих каталогах.

**Не ослабить:** `community.test` сверяет версию записи — читать оба файла с диска; `entry.e2e` — вместо `roles` личка `open`; `accountOf` — личка у субъекта.

**Убыль:** `addRole`, `removeRole`, личка `user` → 6, 7; `STUDENT`, пустой `roles`, фильтр `role`, сканер — предмета нет.

**Мутации** — после гейта, `m` и `$B` — из [брифа Ф3](./3-telegram-out.md#7-случаи). Первые две группы разом, затем третья:

- `m platform/domain backend/member backend/user`
- `m runners/{assembly,bot,moved-bot}/src`
- `m frontend/{app,streams,tasks}`

Руками: вход без стража → 4; `getUser` до права → 6; иной отказ как «нет» → 8.

## 7. Критерии приёмки

Случаи зелёные, `*.snap` без правок, `code=0`. `git grep -nE "SUBSCRIBER|'GUEST'" -- '*.ts'` — только тесты прежней записи; Г и Д — ноль. `docs/state/`: `member/`, `user/` (14 операций), два экрана, оглавления.

## 8. Документы

- `README.md:93-106` — новый вид, второй файл; `data.md` — `data/members/`; `verified-copy.md:34`, `release.md:28` — нет файла; `rules.md:37` — убрать; `member.md`, `user.md`, `product.md`, `about.md`, D-OS-12, 18, 24, DISC-OS-67, `moved-bot/README.md`.
- **Долг.** D-DEBT-20, D-DEBT-48 — удалить. C-DEBT-100 — тоже, всей записью: `UserView` законен, `arch:check` без неё зелёный (проба). Завести новую запись серии C-DEBT (следующий номер — 123, сверить): Признак `OldUserRecord`, Корень `{backend,runners}/*/src/**`. Триггер — откат ниже выпуска не нужен. Критерий: прежних записей (и на проде), класса и скрипта нет, служебная запись бота — не администратор.

## 9. Данные

| Поле `users.json` | Станет | Прежний код прочтёт |
|---|---|---|
| uuid, даты, `version`, имя, источник, `telegramId`, `nick`, пояс | то же | да |
| `roles` | `ADMIN` → `admin`, `AUTHOR` → `members.json`, прочие — снять | **нет**: поле обязательно |
| `directChannel` | `members.json` | да, пометка пропадёт молча |

**После отказа:** вход, запись рядом с прежней — байт в байт; личка после регистрации — человек есть, участника нет; две первые записи участника разом — вторая `VersionConflict` (проба).

**Фикстуры не в git** (`.gitignore:45`): `bun run seed:fixtures` **сносит** каталог своей копии и сеет заново. Пересев — в комнате 3, не при мутациях; затем `data:audit`: ошибок 0, участников 2. Основная копия — со слова Нурболата.

## 10. Комнаты

В конце каждой типы и тесты зелёные; `docs:gen` — 1, 3, 4.

1. **Opus, расширить:** `member` и сборка; `admin` и две операции рядом с прежними, `roles` в схеме — необязательное, `isAdmin` — по обоим видам; `PersonDef` — `admin?`, `author?`; строитель мира пишет оба вида, `members.json` — всегда. Случай 6.
2. **Перевести** — после коммита 1; общих файлов нет, 2а и 2б разом, 2в — рядом:
   - **2а, Opus:** субъект, резолвер, `TelegramGuests`, `test-app.ts`; тесты сборки, `student-group-guard`, `community`, e2e `entry`, `stale-buttons`, `streams-group` (закрывает личку командой — поведение субъекта), `update-stream-snapshot`. 1, 7–9.
   - **2б, Opus:** `ClosedChannels`, два экрана с мирами, `open-school-bot-task-cards.test.ts`, `MovedAudience`, чтение `broadcast.ts`. 10, 11.
   - **2в, Sonnet:** `tests/worlds`, прочие e2e, `school-organizers.test.ts` — без `roles`; сканер, `rules.md`.
3. **Opus, сузить:** `user` без прежнего, ошибки; `OldUserRecord`, аудит, страж, входы; строитель без `roles`; оставшиеся тесты, `profile-world.test-kit.ts`; пересев; долг. 2–5.
4. **Sonnet:** раздел 8.
5. **Ревью — Opus:** reviewer, data-keeper — после мутаций.

## 11. Вердикты

Все четверо согласны.

## 12. Сдача

**Комната 1 (Opus), 2026-12-23** — расширить. Записано координатором с её отчёта.

- **Сделано:** `member` целиком (домен, `backend`, сборка, `DATA_FILES.member`); `admin`, `grantAdmin`, `revokeAdmin` рядом с прежним, `isAdmin` — по обоим видам; строитель мира пишет оба вида и `members.json` — всегда.
- **Красный запуск:** `member.ar` — 15, операции — 24, `user` в домене — 18, `grant-admin` и `revoke-admin` — модулей нет, миры — 2. `RepoContract` (6) зелёный сразу: репозиторий дал генератор.
- **Поломки руками:** 18, поймано 17; выжила подмена пути участников на `DATA_FILES.user` в сборке — закрывает случай 7 чтением `members.json` с диска (2а).
- **Прогоны:** `platform`, `backend`, `frontend` — 5835/0; `runners`, `scripts` — 1954/0. `arch:check` — одно нарушение UI-11: `listClosedChannels` ещё не зовёт ни один экран; снимает 2б.
- **Отступления:** класс `DirectChannel` вместо вопроса `MemberAr`; `MemberAr.isAuthor` не заведён — спрашивает только субъект; `revokeAdmin` и `removeRole('ADMIN')` снимают оба вида.

**Комната 2в (Sonnet)** — миры, e2e, сканер.

- Персоны без `roles`: `ADMIN` → `admin`, `AUTHOR` → `author`, прочие сняты; права те же. Ожидания тестов прежние.
- Правило мира «вошедший без основания» читало роль `MENTOR` записи — теперь список `mentors` (настоящий источник, D-OS-12), администратора, автора и ментора потока; для этого в `WorldState` — `schoolMentorIds`, в файлы мира не пишется. Организатора правило не проверяло и раньше.
- `MentorRoleScanner` удалён; пропуск строк-комментариев в `LineScanner` держит `ui-app-test-scanner.test.ts`.
- **Убыль:** `mentor-role-scanner.test.ts` — 11, предмета нет; добавлено 3.
- **Комнате 3:** `builder.ts` (`personRoles`), `types.ts` (`PersonDef.roles`), `kit-framework.test.ts` — случай о двойной записи.
- **Комнате 4:** `docs/decisions.md` — D-OS-12 («Проверка», «Отвергнуто», «Переиграть»), D-OS-24; `platform/domain/docs/school.md:108`, `member.md:22`, `platform/ui/docs/streams.md:22`.

**Комната 2б (Opus)** — экраны и рассылка.

- `ClosedChannels` в `frontend/app`; «Участники без основания» и «Мои задачи» читают `listClosedChannels` тем же списком uuid, что людей; UI-11 снят. `MovedAudience` берёт личку из участников по uuid, правило — `DirectChannel`; `members.json` рассылке обязателен.
- **Красный запуск:** «без основания» — 3, «Мои задачи» — 3, `MovedAudience` — 3, `broadcast.ts` — 2, `ClosedChannels` — модуля нет. **Поломки руками:** 10, все пойманы.
- **Прогоны:** `frontend/{app,streams,tasks}` — 1239/0; `moved-bot` и карточки дел — 143/0; `arch:check` — 0.
- **Убыль:** у двух экранов случаи «`blocked`, `open`, нет признака» сведены к «закрыт у второго из двух»; `open` и «неизвестно» различает `list-closed-channels.uc.test.ts`.
- **Комнате 3:** страж в `broadcast.ts` — до него прежние `users.json` рядом с `members.json: []` дают заблокировавших адресатами; `broadcast.test.ts` — текст отказа и записи участников по схеме; `docs:gen`.
- **Комнате 4:** `runners/moved-bot/README.md`; `docs/guides/architecture/ui-module.md:62` — `ClosedChannels`.

**Комната 2а (Opus)** — субъект, резолвер, `TelegramGuests`.

- Автор и личка — из `member`, администратор — из учётной записи (пока по обоим видам); одно чтение `getMember` после учётной записи, гостю — нет. После регистрации — `callers.resolve(<uuid>)` и `member.setDirectChannel` от самого человека; отказ — `warn`, человек остаётся.
- `open-school-app.member.test.ts` — случай 7 и часть случая 1; пути файлов литералами, выжившая у комнаты 1 поломка закрыта.
- **Красный запуск:** 24 красных: субъект — 5, резолвер — 7, `telegram-guests` — 5, прочие — 7. **Поломки руками:** 12 из 12.
- **Прогоны:** `runners`, `scripts` — 2013/0; `platform`, `backend`, `frontend` — 5841/0; права — 42/0, менялся только посев.
- **Убыль:** `account.roles` в `school.test` и `entry.e2e` — роли в посеве нет, вместо неё личка `open`; `community` сверяет оба файла целиком; «роль `AUTHOR` записи — автор» перевёрнут: автором не делает.
- **Комнате 3:** случай 1 — `['ADMIN','AUTHOR']`, черновик, `listUsers`; снять `account.roles` в субъекте и его тесте, `viewOf({ roles })` у резолвера, лишний `Omit` в `test-app.ts`; `'GUEST'` — в `profile-person.test.ts:15`, `profile-world.test-kit.ts:59`, `builder.ts:89`, `kit-framework.test.ts:216`; `user.setDirectChannel` больше никто не зовёт.

**Комната 3 (Opus)** — сузить.

- `user` без `roles`, `directChannel`, фильтра `role` и трёх прежних операций (14 операций); `USER_TELEGRAM_NOT_FOUND`; `OldUserRecord` и отказ записи; виды находок в `DataDirAudit`, `REQUIRED_FILES`; `DataDirGuard(dbDir, mode)` на четырёх входах; миры — новый вид; D-DEBT-20, D-DEBT-48, C-DEBT-100 удалены, заведён C-DEBT-123.
- **Красный запуск:** 1 — 3; 2 — 4; 3 — 15 и 4 на фикстурах; 4 — 11; 5 — 1. **Поломки руками:** 27 из 27, среди них каждый вход без стража.
- **Прогоны:** `platform`, `backend`, `frontend` — 5811/0; `runners`, `scripts` — 2044/0; права — 42/0 (файл не менялся) и 58/0.
- **Поиски:** А — `SUBSCRIBER` нет, `'GUEST'` только в тестах прежней записи; Г, Д — документы, снимает комната 4.
- **Фикстуры:** прежние сняты и сверены, затем пересев копии. Новые — людей 15, участников 2, ошибок 0; прежние — «прежнего вида: 15» и «нет файла участников», код 1. Прежние для Ф5 — `~/.cache/t49/fixtures-old`.
- **Убыль:** операции ролей и лички `user` (10) — `member`, `grant-admin`, `revoke-admin`, `open-school-app.member.test`; `STUDENT`, пустой `roles`, фильтр `role` — предмета нет; роли записи у субъекта (3) — случай 1 и тест прав. Прежний случай «отсутствующий файл — не ошибка» — теперь ошибка для обязательных.
- **Решено:** `_app.ts` и `call-app.ts` проверяют каталог как `development` — их зовут и на фикстурах; сухой прогон рассылки тестовый мир допускает.
- **Ф5 обязана завести** `docs/guides/ops/user-split.md` и `scripts/user-split.ts`: на них ссылается отказ старта, а проверка ссылок строк кода не видит.

**Комната 4 (Sonnet)** — документы: `README.md` (оба файла, образцы сверены схемами и стражем), `release.md` (таблица отказов), `data.md`, `backup.md`, `verified-copy.md`, `backend/user/about.md`, концепции `member`, `user`, `school`, `course`, `stream`, `product.md`, `ui-module.md`, `moved-bot/README.md`, DISC-OS-67. Поиск Г и ссылки на удалённые долги — ноль вне решений.

- Тексты D-OS-3, D-OS-12, D-OS-18 координатор вернул к `main`: принятое решение не переписывается, а помечается «Уточнено D-OS-24» (правило documentalist). Поэтому поиск Д находит сканер в `docs/decisions.md` — в тексте решения, законно.
- **Ф5 ставит ссылку на `docs/guides/ops/user-split.md`:** `release.md` (строка «записи прежнего вида»), `README.md` («Установка»), `data.md` («Скрипты и команды»), `release-check.md` («Откат прежних выпусков»).

**Отступления:** названы у комнат 1–4 выше.

**Пробелы:** [мутации](../mutations.md) — 183 из 206 пойманы; по делу одно — счёт записей с ошибкой в тексте отказа стража (`data-dir-guard.ts:71`), закрыть доработкой по ревью; прочие — шум.

**Доработка по ревью (Opus):** `MemberJsonRepo` без файла — исключение на чтение и запись, файл не заводится; вернуть один файл участников — `backup.md`, «Один файл участников»; DISC-OS-68 — вопросы C-DEBT-100; счёт в отказе стража закреплён тестом. Красный запуск — 4 и сквозной случай: на прежнем хранилище автор записывался заново с пустыми ролями. Файл пропал на ходу — бот молчит всем и пишет ошибку в лог, прав никто не теряет; вернули — работает без перезапуска.
