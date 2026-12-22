<!-- dmg-core docs gen — не править -->

# Получить пользователя

Вид: UC (`useCase`) · id: `open-school/user/getUser` · открыт человеку

Публичный профиль пользователя по UUID — без номера и ника Telegram, ролей и зоны; нет пользователя — USER_NOT_FOUND.

Код: `platform/domain/src/user/user/uc/get-user.uc.ts`, `backend/user/src/user/uc/get-user.uc.ts`

## Связи

- → Отказывает ошибкой: [Пользователь не найден](errors.md#user/USER_NOT_FOUND)
- → Работает с агрегатом: [Пользователь](user.md)
- ← Вызывает UC: [Выдать роль платформы](../member/grantRole.md), [Снять роль платформы](../member/revokeRole.md)
- ← Читает UC: [👤 Профиль](../../openSchoolUi/profile/profile.md)

## Свойства

- `type`: query
- `callers`: guest, user, system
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
| `directChannel` | "open" \| "blocked" | нет | Можно ли писать человеку в личку бота: open — да; blocked — нет: бот заблокирован или не открыт. Нет поля — неизвестно, считается open |
| `createdAt` | integer | да | Время создания |
