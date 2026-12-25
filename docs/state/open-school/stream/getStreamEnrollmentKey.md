<!-- dmg-core docs gen — не править -->

# Кодовое слово потока

Вид: UC (`useCase`) · id: `open-school/stream/getStreamEnrollmentKey` · открыт человеку

Кодовое слово для зачисления в поток; читается тем, кто вправе править поток.

Код: `platform/domain/src/stream/stream/uc/get-stream-enrollment-key.uc.ts`, `backend/stream/src/stream/uc/get-stream-enrollment-key.uc.ts`

## Связи

- → Отказывает ошибкой: [Поток не найден](errors.md#stream/STREAM_NOT_FOUND)
- → Работает с агрегатом: [Поток](stream.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Карточка потока](../../openSchoolUi/streams/streamCard.md), [✏️ Изменить поток](../../openSchoolUi/streams/streamEdit.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: `canEdit` — Ментор потока, организатор школы или модератор: `isStreamMentor` — Ментор потока или `isSchoolOrganizer` — Организатор школы или `isModerator` — Модератор; отказ: «Недостаточно прав для правки потока»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор сущности |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `enrollmentKey` | string | нет | Кодовое слово для зачисления; нет — свободная запись |
