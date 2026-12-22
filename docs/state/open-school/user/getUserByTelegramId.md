<!-- dmg-core docs gen — не править -->

# Найти пользователя по Telegram ID

Вид: UC (`useCase`) · id: `open-school/user/getUserByTelegramId`

Учётная запись пользователя по telegramId и его ник — для системы; нет пользователя — USER_TELEGRAM_NOT_FOUND.

Код: `platform/domain/src/user/user/uc/get-user-by-telegram-id.uc.ts`, `backend/user/src/user/uc/get-user-by-telegram-id.uc.ts`

## Связи

- → Отказывает ошибкой: [Пользователь не найден](errors.md#user/USER_TELEGRAM_NOT_FOUND)
- → Работает с агрегатом: [Пользователь](user.md)

## Свойства

- `type`: query
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `telegramId` | integer | да | telegramId пользователя |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `account` | object (поля — в Def) | да | Учётная запись пользователя |
| `nick` | string | нет | Ник в Telegram |
