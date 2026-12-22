# Модуль User

Модуль «User» (Пользователи) отвечает за учётные записи, роли и идентификацию
пользователей платформы Open School. Модуль живёт на DMG: `UserModuleDef`
(`@o-scl/domain/user/contract`) — 16 UC, агрегат `UserAr`, репозиторий сборки
`<dbDir>/users/users.json`.

## Ответственность

- Хранение профиля пользователя: `uuid`, имя (`nameSource` — `default`/`given`), `telegramId`, ник, часовая зона, признак личного канала бота (`directChannel`), роли.
- Ролевая модель (`GUEST`, `SUBSCRIBER`, `MENTOR`, `AUTHOR`, `ADMIN`) и права на
  её изменение.
- Профили для других модулей: чтение по `uuid`, списку `uuid`, `telegramId`;
  адреса Telegram для уведомлений.

## Как взаимодействовать

UC вызываются через корень сборки (`OpenSchoolApp`): в боте — контроллеры, руками —
команда пакета `dmg-core call` (порядок и защита живых данных — `docs/guides/ops/data.md`):

```bash
APP_DATA_DIR=<копия каталога данных> bunx dmg-core call user.listUsers --user <uuid>
APP_DATA_DIR=<копия каталога данных> bunx dmg-core call user.getUser --input '{"uuid":"<uuid>"}' --user <uuid>
```

Имя UC — `<модуль>.<uc>` (имя Def). Субъект — резолвер `Caller` приложения,
`OpenSchoolSubject` (модуль `member`): в боте — по Telegram ID, в `dmg-core call` —
по `--user` (неизвестный — отказ). Операциям `user` от субъекта нужны только
`uuid` и `isAdmin()` (`UserSubject`). Чтения открыты гостю, команды изменения ролей — администратору.

## Доступные действия

### Чтения (гость и пользователь)

- **`getUser`** — публичный профиль по `uuid` (без `telegramId`, ролей и зоны);
  нет пользователя — `USER_NOT_FOUND`.
- **`getUserByTelegramId`** — профиль по Telegram ID (вход бота для
  незарегистрированного гостя).
- **`getUsersByIds`** — пакет публичных профилей по списку `uuid` (до 100).
- **`getMyAccount`** — своя запись целиком (зона, роли); только пользователь,
  uuid — из субъекта.
- **`getUserAccount`** — вся запись по `uuid`; только система (резолвер
  `Caller`).
- **`listUsers`** — список с фильтрами (`role`, `name`, `telegramId`) и
  сортировкой `field:dir`.
- **`getTelegramAddresses`** — адреса Telegram по списку пользователей; только
  система (адресация уведомлений).

### Команды (администратор)

- **`registerGuest`** — регистрация гостя (имя из Telegram необязательно: непригодное или пустое — «Без имени», `nameSource: default`; `directChannel: open`); `telegramId` должен быть свободен
  (иначе `USER_TELEGRAM_ID_TAKEN`).
- **`addRoleToUser`** — выдача роли; повторная выдача ничего не меняет.
- **`removeRoleFromUser`** — снятие роли; последняя роль заменяется на `GUEST`.

### Команды (сам человек)

Вызываются от имени самого пользователя (`callers: ['user']`, `allowAll`), `userId` во входе нет: субъект — из вызова, чужую запись изменить нельзя. Без изменения запись не пишется.

- **`renameUser`** — своё имя (`name`; правило — схема `UserName`, непригодное — `INPUT_VALIDATION`); ставит `nameSource: given`.
- **`setTimeZone`** — своя часовая зона (`timeZone`; нет — сброс к зоне школы).
- **`syncNick`** — ник из Telegram (`nick`; пустой или нет — снять).
- **`setDirectChannel`** — признак личного канала (`open` / `blocked`).

Нет записи субъекта — `USER_NOT_FOUND`.

### Команды (система)

- **`joinCommunity`** — вступление в сообщество (`community`): выдаёт роль
  `SUBSCRIBER`; повтор ничего не меняет.
- **`leaveCommunity`** — выход из сообщества: снимает роль `SUBSCRIBER`.

Вызываются сигналами сообщества (`callers: ['system']`); человеку закрыты,
`dmg-core call` их не вызывает.

## Ошибки

- `USER_NOT_FOUND` — нет пользователя (по `uuid` или `telegramId`).
- `USER_TELEGRAM_ID_TAKEN` — `telegramId` занят другим пользователем.
- `INPUT_VALIDATION` — вход не прошёл схему UC.
- Отказ Policy (`canManageRoles` — роли, `canRegisterGuest` — регистрация) — «Недостаточно прав для выполнения действия».
