<!-- dmg-core docs gen — не править -->

# Одобрить заявку на вход в группу

Вид: UC (`useCase`) · id: `open-school/stream/approveJoinRequest` · открыт человеку

Организатор школы одобряет ждущую заявку: человек остаётся в группе студентов по решению организатора.

Код: `platform/domain/src/stream/group-participant/uc/approve-join-request.uc.ts`, `backend/stream/src/group-participant/uc/approve-join-request.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль)
- → Публикует: [Заявка на вход одобрена](events.md#group-participant/joinApproved)
- → Отказывает ошибкой: [Участник группы не найден](errors.md#group-participant/GROUP_PARTICIPANT_NOT_FOUND), [Заявка уже решена](errors.md#group-participant/GROUP_PARTICIPANT_REQUEST_NOT_PENDING)
- → Работает с агрегатом: [Участник группы студентов школы](group-participant.md)
- ← Вызывает UC: [✅ Принять заявку](../../openSchoolUi/streams/index.md#groupJoinTask/approve)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canDecide` — Организатор школы или модератор: `isSchoolOrganizer` — Организатор школы или `isModerator` — Модератор; отказ: «Решать по группе студентов может организатор школы»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `participantId` | string (uuid) | да | Идентификатор участника группы |

### `output`

_Полей нет._
