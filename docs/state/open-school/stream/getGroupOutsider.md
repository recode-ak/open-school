<!-- dmg-core docs gen — не править -->

# Участник без основания

Вид: UC (`useCase`) · id: `open-school/stream/getGroupOutsider` · открыт человеку

Вход участника в группу без основания и решение по нему — для карточки задачи организатора.

Код: `platform/domain/src/stream/group-participant/uc/get-group-outsider.uc.ts`, `backend/stream/src/group-participant/uc/get-group-outsider.uc.ts`

## Связи

- → Отказывает ошибкой: [Участник группы не найден](errors.md#group-participant/GROUP_PARTICIPANT_NOT_FOUND)
- → Работает с агрегатом: [Участник группы студентов школы](group-participant.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Участник без основания](../../openSchoolUi/streams/index.md#groupOutsiderTask)

## Свойства

- `type`: query
- `callers`: user
- `policy`: `canDecide` — Организатор школы или модератор: `isSchoolOrganizer` — Организатор школы или `isModerator` — Модератор; отказ: «Решать по группе студентов может организатор школы»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `participantId` | string (uuid) | да | Идентификатор участника группы |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userId` | string (uuid) | да | Идентификатор участника без основания |
| `since` | integer | нет | Время входа в группу без основания |
| `status` | "listed" \| "excluded" \| "kept" \| "gone" | да | решения по участнику без основания |
