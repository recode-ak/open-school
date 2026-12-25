<!-- dmg-core docs gen — не править -->

# Прогресс студентов потока

Вид: UC (`useCase`) · id: `open-school/stream/getStreamProgress` · открыт человеку

Студенты потока с положением (отстаёт, ждёт итога, на паузе, завершил, ушёл), прогрессом по программе и отставанием, в порядке внимания ментора, и сводка по ним. Список публичен.

Код: `platform/domain/src/stream/stream/uc/get-stream-progress.uc.ts`, `backend/stream/src/stream/uc/get-stream-progress.uc.ts`

## Связи

- → Отказывает ошибкой: [Поток не найден](errors.md#stream/STREAM_NOT_FOUND)
- → Работает с агрегатом: [Поток](stream.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [📋 Сравнение студентов](../../openSchoolUi/streams/streamCompare.md), [🎓 Карточка студента](../../openSchoolUi/streams/studentCard.md)

## Свойства

- `type`: query
- `callers`: user, guest
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `summary` | object (поля — в Def, отпечаток e8ba) | да | Сводка по студентам потока |
| `students` | object[] (поля — в Def, отпечаток bd33) | да | Студенты потока: критично отстающие, ждущие итога, отстающие, идущие по графику, на паузе, затем завершившие и ушедшие; внутри — по убыванию прогресса |
