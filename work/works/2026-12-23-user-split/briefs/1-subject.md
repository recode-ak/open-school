# Бриф Ф1. Субъект приложения

Модуль `member` («Участник Open School») выбран Нурболатом 2026-12-23 ([spec, раздел 5](../spec.md#5-вопросы-человеку)): фаза ничего не ждёт. Первый шаг, проверка прав, сделан: `runners/assembly/tests/open-school-app.subject.test.ts`.

Места и числа — на `3fc8ba2e9`. Перед началом повтори поиски из раздела 2: расхождение — возврат tech-lead'у.

## 1. Цель и режим

Права, меню и бот спрашивают один класс — `OpenSchoolSubject`, а не агрегат пользователя. После фазы источник любой роли меняется в одном месте. Режим — **поведение сохраняется**; вид записей не меняется.

## 2. Границы

Модули графа: [user](../../../../docs/state/open-school/user/index.md), [course](../../../../docs/state/open-school/course/index.md), [stream](../../../../docs/state/open-school/stream/index.md), [questionnaire](../../../../docs/state/open-school/questionnaire/index.md); новый `member`.

| Признак | Команда | Найдено |
|---|---|---|
| тип субъекта | `git grep -n 'ReadonlyAr<UserAr>' -- '*.ts' ':!platform/domain/src/user' ':!backend/user'` | 16 строк: 5 политик, 3 прикладных модуля, `home-subject.types.ts`, `mentoring-subject.ts`, резолвер, `telegram-guests.types.ts`, `test-app.ts` |
| роль в школе | `git grep -lE 'SchoolRole\b' -- '*.ts'` | 11 файлов: `user`, `stream`, `school-roster.ts` |
| поля записи у субъекта | `git grep -n '\.view()' -- runners/bot/src 'runners/assembly/src/*.ts' frontend/home` без тестов | 4 места: `home-menu.scode.ts:69` (имя), `school-person-places.ts:21` (пояс), `telegram-guests.ts:175` (ник, личка), `telegram-people.ts:28` (номер) |
| помощник тестов | `git grep -lE "user/testing'" -- '*.ts'` | 17 файлов; два из них — миры бота, берут только типы записи и остаются |

**Вне фазы:** операции и виды `user`, кто их вызывает, регистрация от администратора (Ф2); `UserPublicView`, экраны с ником (Ф3); хранение, `MemberAr`, `MentorRoleScanner` (Ф4). Правила политик, их имена и тексты отказов не трогать.

## 3. Было → станет

| Было | Станет |
|---|---|
| `Caller<ReadonlyAr<UserAr>>`; роли школы — второй аргумент `UserAr.restore` | `Caller<OpenSchoolSubject>`; `UserAr` о школе не знает |
| политика: `Pick<ReadonlyAr<UserAr>, …>` | `Pick<OpenSchoolSubject, …>` |
| `course`, `stream`, `questionnaire` зависят от `user` | зависят от `member`; `member` — от `user` |
| бот берёт номер и ник из субъекта | номер — `getTelegramAddresses`, ник — ответ `recognize`; в субъекте Telegram нет |

## 4. Что уже есть

- Каркас: `bunx dmg-core gen module member --write`, затем `bun install`. Генератор просит вставить фабрику в `runners/assembly/src/app.ts` — у нас это `open-school-app.ts`; ещё `DATA_MODULES` в `data-layout.ts`.
- `GetTelegramAddressesUcDef` (`callers: ['system']`) и образец вызова от системы — `runners/bot/src/ui/school-organizers.ts`.
- Проверка резолвера на настоящем приложении — `runners/assembly/src/open-school-caller-resolver.test.ts`; создание потока в тесте сборки — `createStream` в `runners/assembly/tests/open-school-app.test.ts:366`.
- Модуль без операций и агрегатов — временно, до Ф4; пустая карта — как у каркаса.

Долг: ничей триггер не срабатывает; D-DEBT-48 и C-DEBT-100 — Ф4 и Ф2.

## 5. Контракты

**`platform/domain/src/member/open-school-subject.ts`**, экспорт — `member/contract.ts`:

- `SchoolRole` = `'MENTOR' | 'ORGANIZER'` — переезжает из `user` вместе с комментарием.
- `OpenSchoolSubject` — класс без мутаций. Порождение — `OpenSchoolSubject.of({ account: UserView, school: readonly SchoolRole[] })`.
- `uuid: string`; вопросы `isAdmin()`, `isAuthor()`, `isSchoolMentor()`, `isSchoolOrganizer()`, `isNameDefault()`, `isDirectChannelReachable()` — ответы прежние; значения `name(): string`, `timeZone(): string | undefined` (тип — `UserView['timeZone']`), `directChannel(): UserView['directChannel']`.
- Хранит только нужное, а не `account` целиком: `JSON.stringify` субъекта не содержит `telegramId` и ника.

Геттеры здесь допустимы: это не агрегат, DOM-04 о нём не говорит.

**`member/testing.ts`** — `openSchoolSubject({ uuid, admin?: true, author?: true, school?: SchoolRole[], name?, nameSource?, timeZone?, directChannel? })`. Вида записи (`roles`) не знает: в Ф4 вызовы не меняются.

**Резолвер** (`OpenSchoolCallerResolver`): `resolve`, `resolveByTelegramId` — тип ответа `PersonCaller<OpenSchoolSubject>`. Новый `recognize(telegramId, trace)` → `{ caller, nick? }`; `resolveByTelegramId` возвращает его `caller`. Чтение `user` — одно.

**`user`:** `UserSubject` = `Identified` и `isAdmin()`, экспорт из контракта; карта и операции `backend/user` — на нём. Из `UserAr` уходят `schoolRoles`, `isSchoolMentor`, `isSchoolOrganizer`, `isAuthor`, `isNameDefault`, `isDirectChannelReachable` и второй аргумент `restore`; `hasRole`, `isAdmin` остаются до Ф4. `user/testing` теряет `userSubject`.

**Бот:** `TelegramPeople` получает ещё `api` (`Pick<ApiApp<Identified>, 'dispatch'>`); отказ `getTelegramAddresses` — исключение, как нынешний отказ чтения; человека нет в ответе — `undefined`.

| Неверно | Отказ |
|---|---|
| политика спрашивает ник или номер | не компилируется |
| `wish` берёт `member/testing` | `arch:check` (ARC-04): модуль от `member` не зависит; в `wish.policy.test.ts` субъект — `{ uuid }` |

## 6. Сохраняемое поведение

Права всех ролей; «Менторинг» в меню; приветствие с временным именем; пояс экрана; одно чтение человека на обращение к боту; `BOT_ADMIN_UUID` при старте.

## 7. Случаи

**До правок, на старом коде зелёные (сделано)** — `runners/assembly/tests/open-school-app.subject.test.ts`: приложение над временным каталогом, люди — записями в `users.json`, менторы и организаторы — портом `school`; вызывающий — только через `app.callers.resolve`.

| Операция | admin | author | ментор школы | организатор | роль `MENTOR` в записи | обычный | гость |
|---|---|---|---|---|---|---|---|
| `getStep`, шаг опубликован | да | да | да | нет | нет | нет | нет |
| `getStep`, черновик чужого модуля | да | нет | нет | нет | нет | нет | нет |
| `createStream` | нет | нет | да | нет | нет | нет | нет |
| `listGroupOutsiders` | да | нет | нет | да | нет | нет | нет |
| `getQuestionnairesByUser`, анкеты другого человека | да | нет | нет | нет | нет | нет | нет |

«Нет» — `ACCESS_DENIED`, у гостя везде, кроме `getStep`, — `UNAUTHORIZED`; «да» — успех. Таблица сверена пробой на `3fc8ba2e9` (копия фикстур, шесть человек, списки школы портом). `createStream` нужен полный верный вход: иначе всем ответит `INPUT_VALIDATION`.

**Пачкой с кодом:**

1. `OpenSchoolSubject`: администратор и автор — по записи; роль `MENTOR` записи не делает ментором школы; список школы не делает автором; временное имя; личка — нет поля, `open`, `blocked`; в JSON нет номера и ника.
2. `recognize`: знакомый с ником, без ника; незнакомый — гость; прочий отказ — исключение; одно чтение.
3. `peerOf`: номер строкой; неизвестный — `undefined`; отказ — исключение.
4. Сценарии прежние, но четыре файла читают у субъекта запись или её роль — их правим поимённо:
   - `runners/bot/src/ui/telegram-guests.test.ts:99` — ник и личка через `caller.user.view()`; ещё меняется подмена (`recognize`);
   - `runners/bot/src/ui/open-school-bot-community.test.ts:34` — сверяет всю запись, с ролями и версией;
   - `runners/assembly/tests/open-school-app.school.test.ts:82` и `runners/assembly/src/open-school-caller-resolver.test.ts:169,190` — `hasRole('MENTOR')`.

   Запись эти тесты берут `getUserAccount` от системы или с диска, а не у субъекта. «Запись не изменилась» остаётся сверкой **всей** записи: сравнить двух субъектов — ослабить проверку, у них нет ни ника, ни версии.

**Не повторяем:** правила политик — их тесты только переходят на новый помощник. Случаи «роль `MENTOR` записи прав не даёт» в политиках уходят: субъект этой роли не несёт, их держат случай 1 и столбец таблицы. Убыль — таблицей в сдаче. `user.school-roles.test.ts` переезжает к субъекту. Мутаций нет: логика переезжает без изменений.

## 8. Критерии приёмки

- Проверка прав зелёная до правок и после; дифф файла после первой версии — пуст или только импорты.
- Поиск «тип субъекта» пуст; `git grep -nE 'userSubject|schoolRoles\(' -- '*.ts'` пуст.
- `bun run docs:gen`: в диффе `docs/state/` — новый модуль и смена `dependsOn` трёх модулей; операции, правила и тексты прежние.
- `git diff --stat -- '*.snap'` пуст; гейт фазы зелёный.
- Правила: ARC-04, ARC-06, ARC-07, ARC-08, DOM-01, DOM-05, MAN-01, MAN-15; D-OS-12.

## 9. Документы

- `docs/decisions.md` — новое решение, следующий номер серии D-OS: общее и частное о человеке, субъект — класс приложения, Telegram — отдельными операциями; отвергнутое — из spec, 4.6. Субъект-класс в контракте `member` записать **отступлением** от D-53 и D-106 пакета (место типа субъекта — `kernel`) с причиной и ценой — [план, раздел 3](../plan.md#3-устройство), а не ссылкой «D-69 допускает». В D-OS-12 — где теперь роль школы.
- `platform/domain/docs/member.md` — концепция модуля, строка в `index.md` рядом; `platform/domain/docs/user.md`, `school.md` — где упомянута роль школы в субъекте (`git grep -nE 'UserAr|субъект' -- platform/domain/docs docs/guides`).
- `backend/user/about.md`, `docs/guides/architecture/layout.md:24` — субъект вызывающего.

## 10. Комнаты

1. **Opus:** `member`, резолвер, `UserSubject`; `course` целиком — образец; бот.
2. **Sonnet:** `stream`, `questionnaire`, `wish.policy.test.ts`, `home`, `mentoring`, тесты сборки — по образцу `course`; документы и снимок.
3. **Ревью — Opus,** отдельной комнатой.

## 11. Риски

- **Заодно поправить правило.** Политика отвечает не так, как ждёт таблица, — не чинить, вернуть.
- **Порядок модулей в `AppDef`.** `member` — после `user`, до `course`.
- **`peerOf` зовут уведомления и беседы:** молчаливый `undefined` вместо отказа означал бы тихо потерянное сообщение — потому исключение.

**Решено без человека:** субъект с этой фазы не знает вида записи `roles` в помощнике тестов — чтобы тесты не править второй раз в Ф4.

## 12. Вердикты

Заключительный круг брифа — первым шагом комнаты фазы.

## 13. Сдача

**Комната 1 (Opus), 2026-12-23.** tech-lead: согласен — поиски раздела 2 сошлись (16, 11, 4, 17), контракты ложатся на код. Записано координатором с её отчёта.

- Сделано: модуль `member`, резолвер с `recognize`, `UserSubject`, `course`, бот, D-OS-24, правка D-OS-12. Сверх своей части ради целого типа — исходники `stream`, `questionnaire`, `mentoring` без тестов.
- Отклонения: `TelegramPeople` принимает один объект `{ api, callers, channel }`; у `be-member` нет зависимости `valibot` (вернуть в Ф4). Запись у субъекта читали ещё два файла — `entry.e2e.test.ts`, `profile.e2e.test.ts`; переведены на `accountOf` мира.
- Прогоны: проверка прав — 35/0, файл не изменён; `runners/assembly/src` и `runners/bot` с ней — 1409/0; `course`, `member`, `user`, `home`, `mentoring` — 599/0.

Убыль тестов:

| Файл | Случай | Чем держится |
|---|---|---|
| `user.school-roles.test.ts` (удалён, 6) | роли из списка школы; роль `MENTOR` записи ментором не делает | `open-school-subject.test.ts` |
| там же | в записи и видах нет ролей школы | тип: `UserAr` о школе не знает |
| `user.ar.test.ts` | `isNameDefault` (3), `isDirectChannelReachable` (3) | перенесены в `open-school-subject.test.ts` |
| `module.policy.test.ts` | `canReadStepBody`: роль `MENTOR` вне списка — отказ | случай субъекта и столбец таблицы прав |
| `module.policy.test.ts` | `canSeeUnpublished`: «ментор (роль)» стал «ментор школы», ответ — тот же отказ | столбец «ментор школы» таблицы прав |
| `open-school-caller-resolver.test.ts` | `hasRole('MENTOR')`, `schoolRoles()`, `view().roles` | случаи субъекта; `isSchoolMentor()`, `isSchoolOrganizer()` там же |

**Комната 2 (Sonnet), 2026-12-23.** Записано координатором с её отчёта.

- Сделано: 18 файлов тестов `stream`, `questionnaire`, `wish`, сборки; концепция `member`, правки `user.md`, `school.md`, `backend/user/about.md`, `layout.md`; сверх раздела 9 — строка о `member` в `README.md` и `docs/product/about/product.md`; снимок состояния — новый модуль и `dependsOn` трёх модулей.
- Убыль — 1 случай: `stream.policy.test.ts`, `canCreate`, «роль MENTOR вне списка школы» → `open-school-subject.test.ts` и столбец «роль `MENTOR` в записи» таблицы прав. У случаев «ментор школы» в политиках `stream` и `questionnaire` вход больше не несёт роли записи, ответ тот же.
- Решено в комнате: в `wish.policy.test.ts` случай «администратор» оставлен с локальным `{ uuid, isAdmin }` — без него пропала бы проверка «администратор правило не обходит».
- Хвост: `open-school-app.test.ts` местами передаёт субъектом запись `UserView` — так было и до фазы.
- Гейт фазы зелёный (координатор).

**Отступления:** `TelegramPeople` принимает один объект, `be-member` без `valibot`, случай «администратор» в `wish.policy.test.ts` — с локальным субъектом, а не чистым `{ uuid }`; причины — выше.

**Пробелы:** мутаций нет: логика переехала без изменений (раздел 7).

**Красный запуск** (комната 1): `open-school-subject.test.ts` — модуля нет, `Cannot find module`; `recognize` — 4 случая, `is not a function`; `TelegramPeople` и `TelegramGuests` на старом коде при новых подменах — 22 падения.

**Повторные поиски раздела 2:** «тип субъекта» и `userSubject|schoolRoles\(` — ноль; `SchoolRole` — из `member`.

**Случаи:** крайние — все из раздела 7, пробы ревью (7 поломок) пойманы; лишних нет — убыль 14, добавлено 20, 7675 → 7681.
