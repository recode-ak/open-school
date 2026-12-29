<!-- dmg-core docs gen — не править -->

# Заявка на вход в группу студентов

Вид: UC (`useCase`) · id: `open-school/stream/requestGroupJoin`

Подаёт заявку на вход в группу студентов школы: с основанием заявка одобряется сама, без основания ждёт решения организатора.

Код: `platform/domain/src/stream/group-participant/uc/request-group-join.uc.ts`, `backend/stream/src/group-participant/uc/request-group-join.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль), [Открыть задачу приложения](../projects/openAppTask.md) (внешний модуль)
- → Публикует: [Заявка на вход одобрена](events.md#group-participant/joinApproved), [Заявка на вход в группу студентов](events.md#group-participant/joinRequested)
- → Работает с агрегатом: [Участник группы студентов школы](group-participant.md)
- ← Вызывает UC: [Заявка на вступление в группу студентов](../../index.md#openSchoolBot/signal-studentJoinRequested)

## Свойства

- `type`: command
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userId` | string (uuid) | да | Идентификатор пользователя |

### `output`

_Полей нет._
