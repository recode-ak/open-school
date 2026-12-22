<!-- dmg-core docs gen — не править -->

# Назначить администратором

Вид: UC (`useCase`) · id: `open-school/user/grantAdmin`

Делает человека администратором платформы; уже администратор — состояние не меняется.

Код: `platform/domain/src/user/user/uc/grant-admin.uc.ts`, `backend/user/src/user/uc/grant-admin.uc.ts`

## Связи

- → Отказывает ошибкой: [Пользователь не найден](errors.md#user/USER_NOT_FOUND)
- → Работает с агрегатом: [Пользователь](user.md)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canManageAdmins` — Администратор назначает администраторов; отказ: «Недостаточно прав для выполнения действия»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userId` | string (uuid) | да | Идентификатор сущности |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `createdAt` | integer | да | Время создания |
| `updatedAt` | integer | да | Время изменения |
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |
| `name` | string | да | Имя пользователя |
| `roles` | "GUEST" \| "SUBSCRIBER" \| "MENTOR" \| "AUTHOR" \| "ADMIN"[] | нет | Роли пользователя в порядке выдачи |
| `admin` | true | нет | Администратор платформы; нет поля — не администратор |
| `timeZone` | string | нет | Часовая зона (имя IANA) |
| `nameSource` | "default" \| "given" | нет | Источник имени: default — имя по умолчанию, временное; given — задано самим человеком. Нет поля — имя из Telegram, пригодное |
| `directChannel` | "open" \| "blocked" | нет | Можно ли писать человеку в личку бота: open — да; blocked — нет: бот заблокирован или не открыт. Нет поля — неизвестно, считается open |
