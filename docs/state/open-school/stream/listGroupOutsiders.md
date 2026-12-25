<!-- dmg-core docs gen — не править -->

# Участники без основания

Вид: UC (`useCase`) · id: `open-school/stream/listGroupOutsiders` · открыт человеку

Список посторонних в группе студентов школы: вошедшие без основания, первым — вошедший раньше.

Код: `platform/domain/src/stream/group-participant/uc/list-group-outsiders.uc.ts`, `backend/stream/src/group-participant/uc/list-group-outsiders.uc.ts`

## Связи

- → Работает с агрегатом: [Участник группы студентов школы](group-participant.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Участники без основания](../../openSchoolUi/streams/groupOutsiders.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: `canDecide` — Организатор школы или модератор: `isSchoolOrganizer` — Организатор школы или `isModerator` — Модератор; отказ: «Решать по группе студентов может организатор школы»

### `input`

_Полей нет._

### `output`

Массив:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `key` | string (uuid) | да | Идентификатор участника группы |
| `userId` | string (uuid) | да | Идентификатор пользователя |
| `since` | integer | да | Время входа в группу |
