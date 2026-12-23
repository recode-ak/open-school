<!-- dmg-core docs gen — не править -->

# Снять роль платформы

Вид: UC (`useCase`) · id: `open-school/member/revokeRole`

Снимает у человека роль платформы; роли или записи участника нет — ничего не меняется. Нет человека — USER_NOT_FOUND.

Код: `platform/domain/src/member/member/uc/revoke-role.uc.ts`, `backend/member/src/member/uc/revoke-role.uc.ts`

## Связи

- → Вызывает UC: [Люди по списку uuid](../user/getUsersByIds.md) (внешний модуль)
- → Отказывает ошибкой: [Пользователь не найден](../user/errors.md#user/USER_NOT_FOUND) (внешний модуль)
- → Работает с агрегатом: [Участник](member.md)

## Свойства

- `type`: command
- `callers`: user
- `personal`: true
- `policy`: `canManageRoles` — Модератор управляет ролями платформы; отказ: «Недостаточно прав для выполнения действия»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userId` | string (uuid) | да | Идентификатор сущности |
| `role` | "AUTHOR" \| "MODERATOR" | да | Роль платформы: AUTHOR — автор контента; MODERATOR — модератор Open School |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `roles` | "AUTHOR" \| "MODERATOR"[] | да | Роли платформы в порядке выдачи; пусто — ролей нет |
| `directChannel` | "open" \| "blocked" | нет | Можно ли писать человеку в личку бота: open — да; blocked — нет: бот заблокирован или не открыт. Нет поля — неизвестно, считается open |
