<!-- dmg-core docs gen — не править -->

# Основание остаться в группе студентов

Вид: UC (`useCase`) · id: `open-school/stream/getGroupStanding` · открыт человеку

Есть ли у вызывающего основание остаться в группе студентов школы: учится, хочет учиться дальше, выпускник, роль школы или решение организатора.

Код: `platform/domain/src/stream/group-participant/uc/get-group-standing.uc.ts`, `backend/stream/src/group-participant/uc/get-group-standing.uc.ts`

## Связи

- → Работает с агрегатом: [Участник группы студентов школы](group-participant.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [🚪 Ты покинул учёбу](../../openSchoolUi/streams/streamLeft.md), [Ты перестал учиться](../../openSchoolUi/streams/studentLapsed.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: без ограничений

### `input`

_Полей нет._

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `hasBasis` | boolean | да | у вызывающего есть основание остаться в группе студентов школы |
