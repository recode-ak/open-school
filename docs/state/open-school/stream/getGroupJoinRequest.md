<!-- dmg-core docs gen — не править -->

# Заявка на вход в группу

Вид: UC (`useCase`) · id: `open-school/stream/getGroupJoinRequest` · открыт человеку

Текущая заявка участника группы: статус и подавший — для экрана решения организатора.

Код: `platform/domain/src/stream/group-participant/uc/get-group-join-request.uc.ts`, `backend/stream/src/group-participant/uc/get-group-join-request.uc.ts`

## Связи

- → Отказывает ошибкой: [Участник группы не найден](errors.md#group-participant/GROUP_PARTICIPANT_NOT_FOUND)
- → Работает с агрегатом: [Участник группы студентов школы](group-participant.md)
- ← Читает UC: [Заявка в группу студентов](../../openSchoolUi/streams/index.md#groupJoinTask), [Заявка в группу студентов](../../openSchoolUi/streams/groupRequest.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: `canDecide` — Организатор школы или администратор: `isSchoolOrganizer` — Организатор школы или `isAdmin` — Администратор; отказ: «Решать по группе студентов может организатор школы»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `participantId` | string (uuid) | да | Идентификатор участника группы |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userId` | string (uuid) | да | Идентификатор подавшего заявку |
| `status` | "pending" \| "approved" \| "declined" | да | статуса заявки на вход в группу |
| `requestedAt` | integer | да | Время подачи заявки |
