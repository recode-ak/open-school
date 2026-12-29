<!-- dmg-core docs gen — не править -->

# Оставить участника без основания

Вид: UC (`useCase`) · id: `open-school/stream/keepOutsider` · открыт человеку

Организатор школы оставляет в группе студентов того, кто вошёл без основания: решение организатора становится его основанием, и о нём больше не спрашивают, пока он не выйдет из группы.

Код: `platform/domain/src/stream/group-participant/uc/keep-outsider.uc.ts`, `backend/stream/src/group-participant/uc/keep-outsider.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль)
- → Публикует: [Участник без основания оставлен в группе студентов](events.md#group-participant/outsiderKept)
- → Отказывает ошибкой: [У участника появилось основание — решать нечего](errors.md#group-participant/GROUP_PARTICIPANT_HAS_BASIS), [Участник группы не найден](errors.md#group-participant/GROUP_PARTICIPANT_NOT_FOUND), [Участник уже не в списке](errors.md#group-participant/GROUP_PARTICIPANT_NOT_OUTSIDER)
- → Работает с агрегатом: [Участник группы студентов школы](group-participant.md)
- ← Вызывает UC: [✅ Оставить](../../openSchoolUi/streams/index.md#groupOutsiderTask/keep), [✅ Оставить](../../openSchoolUi/streams/groupOutsiders.md#keep)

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
