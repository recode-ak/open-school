# Бриф Ф1. Свой модуль — по договору

Пробы и числа — на `78755b304`. Договор — `open-users` `v0.2.0`: `src/platform/domain/user/`, `docs/contract.md` § 1, § 4.

## 1. Цель и режим

Наш `user` отвечает как пакет; экраны читают людей через один класс `People`. Режим — **поведение сохраняется** ([spec](../spec.md) § 2, П-1, П-2, П-4): изменившийся текст — находка, а не обновление снимка.

## 2. Границы

- **Узлы:** `user`, `member.grantRole`, `member.revokeRole`, `wish.inviteWishers` — `docs/state/open-school/`; все экраны, уведомления и вклады, которые читают людей.
- **Признак мест:** `git grep -nE "GetUsersByIdsUcDef|GetTelegram(Nicks|Addresses)UcDef|Get(User|UserAccount|MyAccount)UcDef|UserPublicView|TelegramNicks|ProfilePerson"`; в документах — «getTelegram», «getMyAccount», «до 100».
- **Вне фазы:** пакет `open-users`, `unavailable` и `SERVICE_UNAVAILABLE` (Ф2, Ф3); файлы `user-split*` (т54); `docs/decisions.md` (уточнение D-OS-24 — Ф2).

## 3. Было → станет

| Было | Станет |
|---|---|
| 11 операций, три вида человека | 6 операций, один `UserView` — с номером, ником и поясом |
| `getUsersByIds` — список, до 100 uuid | `{ users, unavailable }`, длина любая; `unavailable` пуст |
| `getUserByTelegramId` — `{ account, nick }` | человек |
| `syncNick` — `{}` | человек |
| `renameUser`, `setTimeZone`, `syncNick` — только `user` | и `system`; система без человека — `UNAUTHORIZED` |
| экран: профиль и ники — два чтения | одно, `People` |
| «человека нет» решает `getUser` | вызывающий: нет в `users` — `USER_NOT_FOUND` с тем же `payload` (`grantRole`, `revokeRole`, профиль, «Часовой пояс») |

## 4. Что берём готовым

- Def, `UserView`, ошибки — по пакету; `TimeZoneVo` — из ядра школы (план, § 3). `ExternalUserModuleDef` и `TimeZoneVo` в контракте — Ф2.
- `ClosedChannels` (`frontend/app`) — образец общего чтения; `OwnUser` — как `ownUser` пакета. Долг не задет.

## 5. Контракты

**`People`** (`frontend/app/src/people.ts`) — одно чтение на экран, номер наружу не отдаёт.

| Вопрос | Ответ |
|---|---|
| `People.read(read, userIds)` | `Result<People, …>`: отказ чтения — отказ экрана |
| `People.readOrNone(read, userIds)` | `People`; отказ — людей нет, экран открыт |
| `nameOf(uuid)` | имя или `undefined` |
| `personOf(uuid)` | `NamedPersonVo` — без ника |
| `contactOf(uuid)` | `PersonVo` — с ником, если есть; **только у восьми экранов с ником** |
| `registeredAt(uuid)`, `timeZoneOf(uuid)` | день регистрации, пояс — экраны профиля |

Пустой список — чтения нет. Неизвестный uuid — `undefined`.

- `NamedPersonVo` (`platform/ui`, `person-data.ts`) — `PersonVo` без ника: `studentCard`, `studentHistory`.
- `ReviewCardOf.build(people, …)` вместо словаря имён: спрашивает `nameOf`.
- Тестам: `userOf({ uuid, name, … })` и `usersFound(...люди)` из `@o-scl/fe-app/testing` — человек с номером и ответ `getUsersByIds`.
- `WishInvitationDcs`: вопрос и ответ раунда 2 — поле `people` вместо `addresses`.
- `OpenSchoolSubject.of` берёт из человека только `uuid`, имя, его источник и пояс.

## 6. Случаи

Красные до кода, если не сказано иное.

| # | Случай | Уровень |
|---|---|---|
| 1 | `view()` — человек целиком; необязательных полей нет — нет и ключей | `user.ar.test.ts` |
| 2 | порядок входа, повтор uuid, неизвестный пропущен, `unavailable` пуст; 101 uuid — ответ | `get-users-by-ids.uc.test.ts` |
| 3 | по номеру — человек; ответ `syncNick` — человек | тесты операций |
| 4 | система без человека — `UNAUTHORIZED`, записи нет: имя, пояс, ник | тесты операций |
| 5 | человека нет — `USER_NOT_FOUND` у выдачи и снятия; не модератор — `user` не спрошен (зелёный и до) | `grant-role`, `revoke-role` |
| 6 | приглашение: номер из `getUsersByIds`, неизвестный — пропуск с записью в журнал | `wish-invitation.dcs`, `invite-wishers.er` |
| 7 | резолвер: незнакомый uuid — гость; отказ чтения — исключение | `open-school-caller-resolver` |
| 8 | `People`: каждый вопрос; номера нет ни в одном ответе; отказ у `read` и у `readOrNone`; пустой список | `people.test.ts` |
| 9 | профиль и «Часовой пояс»: одно чтение; человека нет и чтение отказало — отказ экрана | `*.scode.test.ts` |
| 10 | **К-5:** данные и адреса всех экранов, данные уведомлений и вкладов, `payload` ошибок операций: номера нет, ник — ровно у восьми экранов | `platform/ui/src/open-school-ui.set.telegram.test.ts` |

К-5 ищет поле по имени и описанию; номер под другим именем и без слов о Telegram ловит ревью.

## 7. Критерии приёмки

Операций шесть, формы — как у пакета; снимки текстов прежние; К-5 красный, если добавить номер или ник в чужой экран; `tsc`, `biome`, `arch:check`, `bun test` зелёные — после комнаты 2. Правила: ARC-04, ARC-15, CODE-02, TST-08, TST-09, DOM-01.

## 8. Комнаты

**Комната 1:** домен и бэкенд, сборка, бот, `People`, все `reads` в `platform/ui`, модуль `profile`, экран `enrollmentRequest` с миром `streams-world.test-kit.ts`, К-5. Ритм — по одному.

**Комната 2:** остальные экраны, пачкой по модулю. `reads` и схемы готовы — правится только код экранов и тесты.

### Образец «было → стало»

А. Имя, отказ чтения глотается (`NO_NAME` или нет поля — как было):

```ts
// было
const users = await read(GetUsersByIdsUcDef, { userIds: [userId] });
const name = (users.ok ? users.value.find((one) => one.uuid === userId) : undefined)?.name ?? NO_NAME;
// стало
const people = await People.readOrNone(read, [userId]);
const name = people.nameOf(userId) ?? NO_NAME;
```

Б. Отказ чтения — отказ экрана или уведомления (образец — `profile-reviews.scode.ts`):

```ts
const people = await People.read(read, ids);
if (!people.ok) return people;
people.value.nameOf(id); // карточке отзыва — card.build(people.value, …)
```

В. С ником (образец — `enrollment-request.scode.ts`): `TelegramNicks.read` уходит, `people.contactOf(id)` вместо `ProfilePerson.of(user, nicks.of(id))`.
Г. Без ника: `people.personOf(id)`, тип — `NamedPersonVo`.

### Файлы комнаты 2

Пути — `frontend/<модуль>/logic/src/`.

36 файлов кода. Буква — образец выше.

- **А** (отказ глотается, имя одного): `learning/shared/progress-source.ts`; `mentoring/set-student-outcome/{outcome-due-task.pcode, student-outcome.scode}.ts`; `peer-review/shared/review-window-closed.ncode.ts`, `write-mentee-review/mentor-review-task.pcode.ts`; `streams/`: `decide-enrollment-request/enrollment-request-task.pcode.ts`, `decide-group-join/group-join-task.pcode.ts`, `decide-return-request/return-request-task.pcode.ts`, `keep-student/{keep-term.scode, student-idle-task.pcode}.ts`, `manage-stream/{lapse-recorded, lapse-reported}.ncode.ts`, `review-outsiders/group-outsider-task.pcode.ts`, `shared/pause-reported.ncode.ts`, `view-request-questionnaire/request-questionnaire.scode.ts`.
- **А, список имён:** `school/explore-school/school-hub.scode.ts` (порядок — списка менторов, пустые имена отсеиваются); `streams/`: `decide-enrollment-request/enrollment-requests.scode.ts`, `review-alumni/alumni-review.scode.ts`, `view-stream-students/stream-compare.scode.ts`, `view-stream/member-names.ts` — удалить, предела 100 нет: `memberNames` карточка собирает по `nameOf`.
- **Б** (отказ — отказ): `courses/shared/wish-confirmed.ncode.ts`; `peer-review/`: `read-scope-reviews/{review-author-notice, scope-reviews.scode}.ts`, `shared/{review-campaign, review-input}.scode.ts`, `write-reviews/review-hub.scode.ts`; `school/explore-school/school-reviews.scode.ts`; `streams/shared/stream-student-card.ts`. Свою проверку «список пуст» убрать: её делает `People`.
- **В** (с ником, отказ глотается): `courses/answer-invite/stream-invite.scode.ts`; `streams/`: `decide-return-request/return-request.scode.ts`, `enroll-in-stream/stream-enroll.scode.ts`, `review-outsiders/group-outsiders.scode.ts` (`contactOf(id)`: имя и ник строки), `view-stream/stream-card.scode.ts`; `tasks/view-my-tasks/my-tasks.scode.ts`.
- **Г** (без ника, отказ глотается): `streams/view-stream-students/student-card.scode.ts`, `mentoring/view-student-history/student-history.scode.ts`.

`streamCard` — **два чтения, как сейчас:** ментор отдельно от имён студентов (они — только при `canComplete`): отказ имён не снимает ментора с карточки.

Последним шагом: удалить `frontend/app/src/telegram-nicks.ts`, `profile-person.ts` и их строки в `index.ts`.

### Тесты комнаты 2

- Миры: `courses-invites`, `learning-world`, `mentoring-world`, `peer-review-campaigns`, `streams-{alumni,group,students}-world`, `tasks-world` (`*.test-kit.ts`); тестов — 34, их находит признак § 2 и `tsc`.
- Ответ мира — `usersFound(userOf({ … }))`; ответ `getTelegramNicks` удаляется, ник — поле `nick` человека.
- «Отказ `getTelegramNicks` — экран без ника» — отдельного чтения больше нет: тест удаляется, строкой в сдаче; «отказ `getUsersByIds`» остаётся. «Ник — одним чтением тем же списком» — остаётся одно чтение `getUsersByIds`.
- `stream-card.scode.test.ts`, «205 студентов»: чтения `[1, 205]`; «ровно 100» — удалить; «отказ пачки» — отказ всех имён, ментор и текст причины прежние.
- Ожидания данных и текстов не меняются.

## 9. Документы

`platform/domain/docs/user.md` § 1, § 3; `member.md` § 3; `platform/ui/docs/profile.md` § 3; `backend/user/about.md`; `docs/guides/architecture/ui-module.md` § 2; DISC-OS-68 — комната 1. `docs/state/` — `bun run docs:gen`.

## 10. Доступ

Номер доступен любому вызывающему `getUsersByIds`, в том числе гостю, и виден в журнале операций — решено (план, § 6). Наружу его держат `People` и схемы данных; сторожит К-5.

## 11. Решено без человека

| Вопрос | Выбрано | Как переиграть |
|---|---|---|
| ник отдельным вопросом | `contactOf` — человек с ником: семь экранов из восьми берут их вместе | `nickOf` рядом |
| `reads` остальных экранов | в комнате 1: без них не грузится вход `platform/ui` и ни один тест | — |
| `TelegramNicks`, `ProfilePerson` | до конца комнаты 2 — поверх `People`: иначе не грузится ни один тест `streams` | удаляет комната 2 |

## 12. Вердикты

- tech-lead: согласен — контракты сверены с `v0.2.0`, список файлов — признаком § 2.
- test-designer: согласен — у каждого критерия § 7 есть случай.

## 13. Сдача

### Комната 1

Готово: домен, бэкенд, сборка, бот, `People`, `platform/ui`, `profile`, `enrollmentRequest`, К-5, документы § 9.

- **Отступления:** `reads`, `TelegramNicks`, `ProfilePerson` — § 11; «неизвестный uuid» больше не пишет предупреждение в журнал: у пакета его нет, а резолвер спрашивает незнакомых постоянно.
- **Красный до кода:** 11 тестов `user` — прежние формы; `People` — нет модуля; `profile` — 52, `enrollmentRequest` — 12: экран читает прежние формы; К-5 — ник в `studentCard` и `studentHistory`. Тесты `member`, `wish`, резолвера и `TelegramPeople` правились вместе с кодом: без удалённых Def файл не грузится.
- **Сразу зелёные:** «система без человека — `UNAUTHORIZED`» — прежде отказывал список `callers`, теперь `OwnUser`.
- **Проверки:** `biome`, `arch:check`, `docs:check`, `docs:links` — зелёные; `tsc` — красный только в файлах § 8.
- **Мутации руками, К-5:** номер в `PersonVo`, номер под чужим именем и ник в `wishConfirmed` — красный каждый раз. `dmg-core mutate` — после комнаты 2: сейчас тесты фронта красные.
- **Пробелы:** нет.

| Удалён | Где покрыто |
|---|---|
| тесты `getUser`, `getUserAccount`, `getMyAccount`, `getTelegramNicks`, `getTelegramAddresses` | операций нет; порядок и неизвестные — `get-users-by-ids.uc.test.ts` |
| `UserAr.telegram`, `UserAr.publicView` | вид один — `UserAr.view` |
| пустой вход `getUsersByIds` | `people.test.ts`: чтения нет |
| порог 100 | порога нет: «больше 100» — ответ |
| `telegram-outside.test.ts` модуля | `platform/ui/src/open-school-ui.set.telegram.test.ts`; `callers` — `docs/state/` |
| `telegram-nicks.test.ts`, `profile-person.test.ts` | `people.test.ts` |
| отказ `getTelegramNicks` в профиле и заявке | чтение одно; отказ `getUsersByIds` — там же |

### Комната 2

Готово: экраны, уведомления и вклады `courses`, `learning`, `mentoring`, `peer-review`, `school`, `streams`, `tasks` читают людей через `People`; миры и тесты § 8; удалены `member-names.ts`, `telegram-nicks.ts`, `profile-person.ts`. Всё легло на образцы.

- **Отступления:** `ProgressRead` (`learning/shared/progress-source.ts`) — тип стал `ReadPort`: прежний с `DomainError` не подходил `People`. Модули переводились одним проходом, тесты гонялись по `frontend` целиком, а не после каждого; коммиты — по парам модулей.
- **Красный до кода:** новых тестов нет — режим «поведение сохраняется».
- **Правки тестов:** форма ответов чтений, миры, названия тестов про ник и пачки; ожидания данных и текстов прежние, снимки не менялись. `stream-card`, 205 студентов — чтения `[1, 205]`.
- **Проверки:** `bun run format` — без правок; `tsc --noEmit` — 0 ошибок; `bun test` — 8011 зелёных, 686 файлов; `scripts/agent-gate.ts` — зелёный. e2e «лог без данных» — зелёный. `dmg-core mutate` не гонялся.
- **Хвосты:** `group-outsiders.scode.test.ts`, «ник есть, а профиля нет» — после объединения чтений ник без профиля невозможен, тест проверяет это только миром.

| Удалён | Где покрыто |
|---|---|
| «отказ `getTelegramNicks`» — `streamInvite`, `streamEnroll`, `returnRequest`, «Участники без основания», `streamCard`, «Мои задачи» | чтение одно; отказ `getUsersByIds` — в тех же файлах |
| `stream-card`, «ровно 100 студентов» | порога нет; «205 студентов» |
