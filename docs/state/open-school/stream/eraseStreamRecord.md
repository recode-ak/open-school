<!-- dmg-core docs gen — не править -->

# Стереть запись потока в polis

Вид: UC (`useCase`) · id: `open-school/stream/eraseStreamRecord` · открыт человеку

Ментор потока просит стереть итог дня, записанный школой в полис потока. Слова стираются ближайшим прогоном задания; вернуть их нельзя, день в отчётности остаётся. Повтор просьбы ничего не меняет.

Код: `platform/domain/src/stream/study-day/uc/erase-stream-record.uc.ts`, `backend/stream/src/study-day/uc/erase-stream-record.uc.ts`

## Связи

- → Отказывает ошибкой: [Поток не найден](errors.md#stream/STREAM_NOT_FOUND)
- → Работает с агрегатом: [Поток](stream.md)
- ← Вызывает UC: [🗑 Стереть](../../openSchoolUi/streams/streamRecords.md#erase)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canManageRecords` — Ментор потока: `isStreamMentor` — Ментор потока; отказ: «Записи потока в polis разбирает его ментор»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `day` | string (date) | да | День записи |

### `output`

_Полей нет._
