<!-- dmg-core docs gen — не править -->

# Учётная запись пользователя

Вид: UC (`useCase`) · id: `open-school/user/getUserAccount`

Учётная запись пользователя по UUID — для системы; нет пользователя — USER_NOT_FOUND.

Код: `platform/domain/src/user/user/uc/get-user-account.uc.ts`, `backend/user/src/user/uc/get-user-account.uc.ts`

## Связи

- → Отказывает ошибкой: [Пользователь не найден](errors.md#user/USER_NOT_FOUND)
- → Работает с агрегатом: [Пользователь](user.md)

## Свойства

- `type`: query
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `name` | string | да | Имя пользователя |
| `nameSource` | "default" \| "given" | нет | Источник имени: default — имя по умолчанию, временное; given — задано самим человеком. Нет поля — имя из Telegram, пригодное |
| `timeZone` | string | нет | Часовая зона (имя IANA) |
| `admin` | true | нет | Администратор платформы; нет поля — не администратор |
| `createdAt` | integer | да | Время создания |
