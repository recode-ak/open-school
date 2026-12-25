<!-- dmg-core docs gen — не править -->

# Шаги уроков потока

Вид: UC (`useCase`) · id: `open-school/stream/getStreamLessonSteps` · открыт человеку

Шаги уроков из программы потока по порядку прохождения, для его студента, ментора или модератора — независимо от статуса шагов в курсе; урока вне программы в ответе нет.

Код: `platform/domain/src/stream/stream/uc/get-stream-lesson-steps.uc.ts`, `backend/stream/src/stream/uc/get-stream-lesson-steps.uc.ts`

## Связи

- → Вызывает UC: [Шаги снимка потока](../course/getSnapshotSteps.md)
- → Отказывает ошибкой: [Поток не найден](errors.md#stream/STREAM_NOT_FOUND)
- → Работает с агрегатом: [Поток](stream.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Урок программы](../../openSchoolUi/learning/programLesson.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: `canReadContent` — Студент потока, ментор потока или модератор: `isStreamStudent` — Студент потока или `isStreamMentor` — Ментор потока или `isModerator` — Модератор; отказ: «Нет доступа к материалам потока»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `lessonIds` | string (uuid)[] | да | Уроки |

### `output`

Словарь по ключу:

Массив:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор шага |
| `description` | string | да | Описание шага |
| `status` | "draft" \| "published" \| "archived" | да | Статус шага: черновик, опубликован, в архиве |
