<!-- dmg-core docs gen — не править -->

# Сверить ник

Вид: UC (`useCase`) · id: `open-school/user/syncNick`

Записывает ник человека из Telegram; пустой или нет — ник снят. Тот же ник ничего не меняет. Система без человека — UNAUTHORIZED.

Код: `platform/domain/src/user/user/uc/sync-nick.uc.ts`, `backend/user/src/user/uc/sync-nick.uc.ts`

## Связи

- → Отказывает ошибкой: [Пользователь не найден](errors.md#user/USER_NOT_FOUND)
- → Работает с агрегатом: [Пользователь](user.md)

## Свойства

- `type`: command
- `callers`: user, system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `nick` | string | нет | Ник в Telegram; пустой или нет — ника нет |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `name` | string | да | Имя человека |
| `nameSource` | "default" \| "given" | нет | Источник имени: default — имя по умолчанию, временное; given — задано самим человеком. Нет поля — имя из Telegram, пригодное |
| `telegramId` | integer | да | Номер Telegram человека |
| `nick` | string | нет | Ник в Telegram |
| `timeZone` | string | нет | Часовая зона (имя IANA) |
| `createdAt` | integer | да | Время создания |
