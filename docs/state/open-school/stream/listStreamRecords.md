<!-- dmg-core docs gen — не править -->

# Записи потока в polis

Вид: UC (`useCase`) · id: `open-school/stream/listStreamRecords` · открыт человеку

Итоги потока в polis за последний год, свежие сверху: итоги дней школы и общие записи других приложений. Записей о студентах нет: их видит и стирает сам студент. Отмечено, какие записи ментор может стереть: только итоги дня, записанные школой. polis молчит — отказ «сервис недоступен».

Код: `platform/domain/src/stream/stream/uc/list-stream-records.uc.ts`, `backend/stream/src/stream/uc/list-stream-records.uc.ts`

## Связи

- → Вызывает UC: [Что сделано за дни](../reports/listReports.md) (внешний модуль)
- → Отказывает ошибкой: [Полиса нет](../polis/errors.md#polis/POLIS_NOT_FOUND) (внешний модуль), [Проекта нет](../projects/errors.md#project/PROJECT_NOT_FOUND) (внешний модуль), [Поток не найден](errors.md#stream/STREAM_NOT_FOUND)
- → Работает с агрегатом: [Поток](stream.md)
- ← Читает UC: [📒 Записи в polis](../../openSchoolUi/streams/streamRecords.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: `canManageRecords` — Ментор потока: `isStreamMentor` — Ментор потока; отказ: «Записи потока в polis разбирает его ментор»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `title` | string | да | Название потока |
| `records` | object[] (поля — в Def, отпечаток 855b) | да | Итоги потока, свежие сверху |
