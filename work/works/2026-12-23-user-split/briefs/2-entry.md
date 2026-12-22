# Бриф Ф2. Вход и регистрация

Места, числа и пробы — на `030eba1d5`. Перед началом повтори поиски раздела 2: расхождение — возврат tech-lead'у.

## 1. Цель и режим

Бот регистрирует людей сам; один номер Telegram — одна запись; список людей видит только администратор; мёртвое «сообщество» удалено. Режим — **поведение для людей сохраняется**; доступ и одновременная регистрация меняются намеренно (К-2, К-5, К-9).

## 2. Границы

Узел — [user](../../../../docs/state/open-school/user/index.md) и `runners/bot`. Поиски — с хвостом `-- ':!CHANGELOG.md' ':!work' ':!authoring'`.

| Признак | Команда | Найдено |
|---|---|---|
| А. сообщество | `git grep -nE 'joinCommunity\|leaveCommunity\|JoinCommunity\|LeaveCommunity\|join-community\|leave-community\|UserCommunity\|COMMUNITY_ROLES\|communityChat'` | 69 строк, 24 файла: `user` в домене и `backend`, диспетчер, `main.ts`, `open-school-node.ts`, документы |
| Б. администратор бота | `git grep -nE 'BOT_ADMIN_UUID\|botAdminUuid'` | 35 строк, 15 файлов: `README.md`, `release-check.md:18`, `runners/bot` |
| В. прежняя регистрация | `git grep -nE 'registerGuest\|RegisterGuest\|register-guest\|telegramIdFree\|TELEGRAM_ID_TAKEN\|canRegisterGuest\|UserRules'` | 84 строки, 21 файл |
| Г. кто зовёт `listUsers` | `git grep -lE 'listUsers\|ListUsers' … ':!docs/state'` | вне `user` — только тесты: `open-school-app.test.ts:1244,1279`, `open-school-app.oplog.test.ts:150`, `scripts/call-app.test.ts:32` |
| Д. то же словами | `git grep -niE 'бот-польз\|бот-админ\|админа бота\|бота-админа'` | `README.md:93,113-115`, комментарии бота, мир `core-education.ts:133`, `dev-mode.ts:120` |

**Остаётся:**

- `SUBSCRIBER`, `GUEST`, `MENTOR` в схеме, мирах и тестах — Ф4: живые записи их содержат.
- `COMMUNITY_GROUP_ID`, `COMMUNITY_GROUP_URL`: ссылка на экранах и сверка «группы не совпадают» (`open-school-bot.ts:138`).
- Человек `botAdmin` в мире и его фильтр в `dev-mode.ts`: такая запись есть и на проде.

**Вне фазы:** состав видов и вход-фильтр `telegramId` у `listUsers` (Ф3); фильтр `role`, личка второй командой, `admin` (Ф4).

## 3. Было → станет

| Было | Станет |
|---|---|
| `registerGuest` от администратора; номер занят — отказ | `registerByTelegram` от системы; номер занят — тот же человек |
| два вызова разом — две записи | одна; проигравшему — `VERSION_CONFLICT`, бот повторяет |
| `listUsers`, `getUserByTelegramId` открыты гостю | администратору; системе |
| бот не стартует без администратора | проверки при старте нет |
| состав группы сообщества — через очередь | без очереди, как у прочих групп |

## 4. Что уже есть

- Операция от системы — `get-telegram-addresses.uc.ts` и его тест; вызов из бота — `school-organizers.ts`.
- `VersionConflict` — из `dmg-core/app`, отказ из него делает `UnitOfWork.commit`; код — `CoreErrors.VERSION_CONFLICT.code`.
- Субъект-администратор тестам сборки — `openSchoolSubject({ uuid, admin: true })`.

Долг: C-DEBT-100 и D-DEBT-20 сужаются (раздел 9), D-DEBT-48 — Ф4.

## 5. Контракты

**`registerByTelegram`** (`register-by-telegram.uc.ts` в домене и `backend/user`): команда, `callers: ['system']`, `allowAll`; вход прежний — `telegramId`, `name?`, `nick?`; выход — `UserView` (сузится в Ф3); своих ошибок и правил нет. `load` ищет человека по номеру; найден — его вид, запись, имя и ник не трогаются.

**`getUserByTelegramId`:** `callers: ['system']`, остальное как есть.

**`listUsers`:** `callers: ['user']`, правило `canListUsers` («администратор»); `limit` — не больше 100; субъект — `UserSubject`.

**`UserJsonRepo.write`:** запись новая (`ar.storedVersion === undefined`), а номер есть в уже прочитанных строках — `throw new VersionConflict(this.aggregate, ar.uuid)`. Второго чтения нет. Лежащую запись не сверять: человек с двойником не сменил бы ни ник, ни имя.

**`TelegramGuests`:** из состава уходит `botAdminUuid`, `callers` — `Pick<…, 'recognize'>`. Незнакомый — `registerByTelegram` от системы; `VERSION_CONFLICT` — та же команда ещё раз, один раз; второй или иной отказ — `error` с кодом, как сейчас.

**Удаляется:** `canRegisterGuest`, `UserRules`, `TELEGRAM_ID_TAKEN`; `joinCommunity`, `leaveCommunity` (Def, UC, экспорт, карты), методы `UserAr`, `UserCommunityName`, `UserCommunity`, `COMMUNITY_ROLES`; `communityChat` — в `UpdateDispatcher` и вторым аргументом `UpdateKeys.chat`; `botAdminUuid` — в `config.ts`, `OpenSchoolBotSpec`, `main.ts` (блок «Верификация бота» целиком).

## 6. Сохраняемое поведение

Регистрирует только личное обращение, одно чтение человека на обращение, данных человека в логе нет; бот молчит в группе сообщества; очередь группы студентов.

## 7. Случаи

**Красные до кода** (проба; случай 2 — на `registerGuest`):

1. `user.json-repo.test.ts`: две новые записи с одним номером разом — одна записана, вторая — `VersionConflict`. Сейчас записаны обе.
2. `user.module.test.ts`: `registerByTelegram` дважды разом — в файле одна запись. Сейчас две.
3. `open-school-app.subject.test.ts`, новая таблица `listUsers`: администратор — успех; автор, ментор школы, организатор, роль `MENTOR` в записи, обычный — `ACCESS_DENIED`; гость — `UNAUTHORIZED`. Сейчас успех у всех семи. Прежние 35 случаев не трогать.
4. `list-users.uc.test.ts`: `limit: 101` — `INPUT_VALIDATION`, 100 проходит. Сейчас 101 — успех.

**Красные отсутствием операции, правила или повтора:**

5. `register-by-telegram.uc.test.ts`: новый человек — как в прежнем тесте; номер занят — тот же uuid, имя и ник прежние, записей нет.
6. `user.policy.test.ts`: `canListUsers` — администратор да, прочий нет.
7. `telegram-guests.test.ts`: первый вызов отвечает `VERSION_CONFLICT`, а человек уже заведён — два вызова, человек один, `error` нет; оба отказали — ровно два вызова, один `error` с кодом; иной отказ — один вызов.

**Зелёный и до, и после:** 8. `user.json-repo.test.ts`: в файле два человека с одним номером — правка любого проходит, второй цел.

**Правятся поимённо:** в `get-user-by-telegram-id.uc.test.ts` зовёт система; `open-school-app.test.ts:1244,1279` — субъект-администратор (нынешний `ACTOR` — запись без `isAdmin()`); `call-app.test.ts:32` — `getMyAccount`: ментору список закрыт.

**Не повторяем:** `callers` операций системы — держит снимок состояния.

**Убыль** (в сдаче — таблицей):

| Файл | Случаев | Чем держится |
|---|---|---|
| `join-community`, `leave-community`, `user.community.ar` | 6 | поведение удалено; роли — `user.ar.test.ts` |
| `user.rules`, `register-guest.uc`, `user.policy` (`canRegisterGuest`) | 7 | случаи 1, 5; право — `callers` |
| `telegram-guests`: `TELEGRAM_ID_TAKEN`, сверка «админ не тронут» | 1 | случай 7 |
| `config`: неверный `BOT_ADMIN_UUID` | 1 | переменной нет |
| `update-keys`, `update-dispatcher`: группа сообщества | 4 и строки таблиц | «прочая группа»; два теста очереди **переводятся** на группу студентов |

**Мутации** — нужны, меняется логика. После зелёного гейта, фоном: два файла — дольше 75 с.

```bash
bunx dmg-core mutate --base <коммит до фазы> --report work/works/2026-12-23-user-split/mutations.md \
  --tests backend/user/src/user/uc/list-users.uc.test.ts --tests runners/assembly/tests/open-school-app.subject.test.ts
```

Руками, чего нет в отчёте: снято «только новая» → падает 8; снята сверка → 1, 2; `canListUsers` → `allowAll` → 3; потолок 101 и 99 → 4; повтор на любой отказ, без повтора, без предела → 7.

## 8. Критерии приёмки

- Поиски А, Б, В пусты; Д — только мир и `dev-mode`.
- Случаи 1–8 зелёные; `open-school-app.subject.test.ts` — только добавление, `entry.e2e.test.ts` без правок.
- `docs/state/`: ушли три операции, правило и ошибка, пришла `registerByTelegram`, изменились `listUsers` и `getUserByTelegramId`; у других модулей диффа нет.
- `git diff --stat -- '*.snap'` пуст; гейт фазы — `code=0`. Правила: ARC-12, MAN-11, TST-08.

## 9. Документы

- `README.md:70,93-115` — без переменной и второй записи; `release-check.md:18` — без переменной.
- `backend/user/about.md` — операций 14, регистрация, список (`call` — от администратора), сообщество.
- `platform/domain/docs/user.md` § 4 — регистрирует система, повтор возвращает того же. D-OS-18, «Регистрация» — то же одной фразой.
- **C-DEBT-100:** остаётся только `UserView` в выходах. Критерий: `listUsers` — только администратору, признака в Месте нет; снимается в Ф4. Место и Признак не менять: `UserView` в обоих файлах ещё есть (ARC-12).
- **D-DEBT-20:** остаётся роль `SUBSCRIBER` в схеме, мирах и данных; удалённое не называть.

## 10. Данные

Живые данные не читались; вид — по `UserState`, `UserJsonRepo`.

| Что | Было → станет | Прежний код прочтёт |
|---|---|---|
| поля записи | без изменений | да |
| `SUBSCRIBER` у лежащих | остаётся; менявшие его операции никто не звал | да |
| двойники по номеру | остаются. Как и сейчас: вход берёт первую запись, а правка уносит свою в конец файла — следующий вход возьмёт второго | да |

Переноса и копии не нужно. Откату на прежний код нужны `BOT_ADMIN_UUID` в окружении и `ADMIN` у служебной записи: до конца срока отката не удалять ни то, ни другое.

## 11. Доступ

Регистрация — без проверки прав, но людям и ручному вызову закрыта `callers`.

## 12. Комнаты

Строго по очереди, вторая — после коммита первой: общие файлы — `contract.ts`, оба `user.module.ts`, `main.ts`, `open-school-node.ts`.

1. **Opus:** разделы 5, 7 без сообщества; поиск Б с `README.md` и `release-check.md`; тесты сборки и `call-app`. В конце типы и тесты зелёные, снимок состояния — старый.
2. **Sonnet:** поиск А по списку; тесты диспетчера и `UpdateKeys`; `about.md`, `user.md`, `decisions.md`, долг; `bun run docs:gen`.
3. **Ревью — Opus**, отдельной комнатой; до него — мутации.

Ритм — пачкой: сначала случаи 1–4 и 8.

## 13. Риски

- **Повтор без предела** занял бы очередь чата навсегда — предел в случае 7.
- **Проверки при старте нет:** бот запустится и без администратора.

## 14. Вердикты

- **tech-lead:** согласен — поиски повторены, контракты ложатся на код.
- **test-designer:** согласен — красные проверены, убыль названа.
- **data-keeper:** согласен — вид записи прежний, условие отката названо.

## 15. Сдача

Пишет исполнитель.
