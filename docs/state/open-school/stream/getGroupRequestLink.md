<!-- dmg-core docs gen — не править -->

# Ссылка в группу с заявкой

Вид: UC (`useCase`) · id: `open-school/stream/getGroupRequestLink` · открыт человеку

Ссылка школы на группу студентов, по которой человек просится в группу: заявку решает организатор, если основания нет. Приходит тому, о ком у школы есть запись участника группы.

Код: `platform/domain/src/stream/group-participant/uc/get-group-request-link.uc.ts`, `backend/stream/src/group-participant/uc/get-group-request-link.uc.ts`

## Связи

- → Работает с агрегатом: [Участник группы студентов школы](group-participant.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Ты больше не в группе студентов](../../openSchoolUi/streams/alumniGroupExcluded.md), [Тебя исключили из группы](../../openSchoolUi/streams/groupOutsiderExcluded.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: без ограничений

### `input`

_Полей нет._

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `requestUrl` | string | нет | Ссылка школы в группу студентов с заявкой |
