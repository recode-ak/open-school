<!-- dmg-core docs gen — не править -->

# Зарегистрировать по Telegram

Вид: UC (`useCase`) · id: `open-school/user/registerByTelegram`

Человек с этим telegramId: заведён — он же, без изменений; нет — новый с именем из Telegram (непригодное или пустое — «Без имени») и необязательным ником.

Код: `platform/domain/src/user/user/uc/register-by-telegram.uc.ts`, `backend/user/src/user/uc/register-by-telegram.uc.ts`

## Связи

- → Работает с агрегатом: [Пользователь](user.md)

## Свойства

- `type`: command
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `telegramId` | integer | да | telegramId пользователя |
| `name` | string | нет | Имя из Telegram как есть; непригодное или пустое — имя по умолчанию |
| `nick` | string | нет | Ник в Telegram |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `name` | string | да | Имя пользователя |
| `nameSource` | "default" \| "given" | нет | Источник имени: default — имя по умолчанию, временное; given — задано самим человеком. Нет поля — имя из Telegram, пригодное |
| `timeZone` | string | нет | Часовая зона (имя IANA) |
| `admin` | true | нет | Администратор платформы; нет поля — не администратор |
| `createdAt` | integer | да | Время создания |
