<!-- dmg-core docs gen — не править -->

# Участник по человеку

Вид: UC (`useCase`) · id: `open-school/member/getMember`

Роли платформы и личка бота человека по его uuid — для системы; записи участника нет — MEMBER_NOT_FOUND.

Код: `platform/domain/src/member/member/uc/get-member.uc.ts`, `backend/member/src/member/uc/get-member.uc.ts`

## Связи

- → Отказывает ошибкой: [Участник не найден](errors.md#member/MEMBER_NOT_FOUND)
- → Работает с агрегатом: [Участник](member.md)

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
| `roles` | "AUTHOR" \| "MODERATOR"[] | да | Роли платформы в порядке выдачи; пусто — ролей нет |
| `directChannel` | "open" \| "blocked" | нет | Можно ли писать человеку в личку бота: open — да; blocked — нет: бот заблокирован или не открыт. Нет поля — неизвестно, считается open |
