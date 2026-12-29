<!-- dmg-core docs gen — не править -->

# Принять вступление в группу студентов

Вид: UC (`useCase`) · id: `open-school/stream/acceptGroupJoin`

Принимает вступление в группу студентов школы: у кого нет основания состоять в ней, тот попадает в посторонние, и организаторы получают событие.

Код: `platform/domain/src/stream/group-participant/uc/accept-group-join.uc.ts`, `backend/stream/src/group-participant/uc/accept-group-join.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль), [Открыть задачу приложения](../projects/openAppTask.md) (внешний модуль)
- → Публикует: [Посторонний в группе студентов](events.md#group-participant/outsiderJoined)
- → Работает с агрегатом: [Участник группы студентов школы](group-participant.md)
- ← Вызывает UC: [Участник вступил в группу студентов](../../index.md#openSchoolBot/signal-studentJoined)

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
