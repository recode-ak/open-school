<!-- dmg-core docs gen — не править -->

# Кто я

Вид: UC (`useCase`) · id: `open-school/member/getMe`

Uuid спросившего — вход для операций о нём самом — и его роли; пусто — ролей нет, это обычный участник или студент.

Код: `platform/domain/src/member/member/uc/get-me.uc.ts`, `backend/member/src/member/uc/get-me.uc.ts`

## Связи

- → Работает с агрегатом: [Участник](member.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: без ограничений

### `input`

_Полей нет._

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userId` | string (uuid) | да | Идентификатор спросившего |
| `roles` | "MODERATOR" \| "AUTHOR" \| "MENTOR" \| "ORGANIZER"[] | да | Роли спросившего на платформе и в школе |
