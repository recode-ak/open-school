<!-- dmg-core docs gen — не править -->

# Исключить постороннего из группы

Вид: UC (`useCase`) · id: `open-school/stream/excludeOutsider` · открыт человеку

Организатор школы исключает из группы студентов того, кто вошёл в неё без основания; появилось основание — исключение отклоняется. Исключённому бот пишет причину и слово организатора, если оно есть.

Код: `platform/domain/src/stream/group-participant/uc/exclude-outsider.uc.ts`, `backend/stream/src/group-participant/uc/exclude-outsider.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль)
- → Публикует: [Посторонний исключён из группы студентов](events.md#group-participant/outsiderExcluded)
- → Отказывает ошибкой: [У участника появилось основание — решать нечего](errors.md#group-participant/GROUP_PARTICIPANT_HAS_BASIS), [Участник группы не найден](errors.md#group-participant/GROUP_PARTICIPANT_NOT_FOUND), [Участник уже не в списке](errors.md#group-participant/GROUP_PARTICIPANT_NOT_OUTSIDER)
- → Работает с агрегатом: [Участник группы студентов школы](group-participant.md)
- ← Вызывает UC: [🚪 Исключить](../../openSchoolUi/streams/index.md#groupOutsiderTask/exclude), [🚪 Исключить](../../openSchoolUi/streams/groupOutsiders.md#exclude)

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
