<!-- dmg-core docs gen — не править -->

# Отклонить заявку на вход в группу

Вид: UC (`useCase`) · id: `open-school/stream/declineJoinRequest` · открыт человеку

Организатор школы отклоняет ждущую заявку, возможно со своим словом: в группу человек не попадает, бот пишет ему об отказе, повторить заявку он может.

Код: `platform/domain/src/stream/group-participant/uc/decline-join-request.uc.ts`, `backend/stream/src/group-participant/uc/decline-join-request.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль)
- → Публикует: [Заявка на вход отклонена](events.md#group-participant/joinDeclined)
- → Отказывает ошибкой: [Участник группы не найден](errors.md#group-participant/GROUP_PARTICIPANT_NOT_FOUND), [Заявка уже решена](errors.md#group-participant/GROUP_PARTICIPANT_REQUEST_NOT_PENDING)
- → Работает с агрегатом: [Участник группы студентов школы](group-participant.md)
- ← Вызывает UC: [❌ Отклонить заявку](../../openSchoolUi/streams/index.md#groupJoinTask/decline)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canDecide` — Организатор школы или модератор: `isSchoolOrganizer` — Организатор школы или `isModerator` — Модератор; отказ: «Решать по группе студентов может организатор школы»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `participantId` | string (uuid) | да | Идентификатор участника группы |
| `note` | string | нет | Необязательное слово организатора — для человека |

### `output`

_Полей нет._
