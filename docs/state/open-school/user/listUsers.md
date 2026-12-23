<!-- dmg-core docs gen — не править -->

# Список пользователей

Вид: UC (`useCase`) · id: `open-school/user/listUsers`

Пользователи с фильтром по имени, сортировкой и лимитом; по умолчанию — 20 последних созданных.

Код: `platform/domain/src/user/user/uc/list-users.uc.ts`, `backend/user/src/user/uc/list-users.uc.ts`

## Связи

- → Работает с агрегатом: [Пользователь](user.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: `canListUsers` — Администратор видит список людей; отказ: «Список людей видит только администратор»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `limit` | integer | нет | Сколько пользователей вернуть, не больше 100 |
| `name` | string | нет | Подстрока имени |
| `sort` | "createdAt:asc" \| "createdAt:desc" \| "name:asc" \| "name:desc" | нет | Поле и направление сортировки |

### `output`

Массив:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `name` | string | да | Имя пользователя |
| `nameSource` | "default" \| "given" | нет | Источник имени: default — имя по умолчанию, временное; given — задано самим человеком. Нет поля — имя из Telegram, пригодное |
| `timeZone` | string | нет | Часовая зона (имя IANA) |
| `admin` | true | нет | Администратор платформы; нет поля — не администратор |
| `createdAt` | integer | да | Время создания |
