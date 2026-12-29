<!-- dmg-core docs gen — не править -->

# Принять выход из группы студентов

Вид: UC (`useCase`) · id: `open-school/stream/acceptOutsiderLeave`

Принимает выход из группы студентов школы: запись о входе без основания снимается; о ком не решали — событие `outsiderLeft`.

Код: `platform/domain/src/stream/group-participant/uc/accept-outsider-leave.uc.ts`, `backend/stream/src/group-participant/uc/accept-outsider-leave.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль), [Открыть задачу приложения](../projects/openAppTask.md) (внешний модуль)
- → Публикует: [Участник без основания вышел из группы студентов](events.md#group-participant/outsiderLeft)
- → Работает с агрегатом: [Участник группы студентов школы](group-participant.md)
- ← Вызывает UC: [Участник без основания вышел из группы студентов](../../index.md#openSchoolBot/signal-studentOutsiderLeft)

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
