<!-- dmg-core docs gen — не править -->

# Предпросмотр обновления контента потока

Вид: UC (`useCase`) · id: `open-school/stream/previewStreamContentSync`

Сравнивает снимок потока с актуальным контентом модуля и строит план по студентам.

Код: `platform/domain/src/stream/stream/uc/preview-stream-content-sync.uc.ts`, `backend/stream/src/stream/uc/preview-stream-content-sync.uc.ts`

## Связи

- → Вызывает UC: [Снимок контента модуля](../course/getModuleSnapshot.md)
- → Отказывает ошибкой: [Модуль не найден](../course/errors.md#module/MODULE_NOT_FOUND), [Поток не найден](errors.md#stream/STREAM_NOT_FOUND)
- → Работает с агрегатом: [Поток](stream.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: `canManage` — Ментор потока или модератор: `isStreamMentor` — Ментор потока или `isModerator` — Модератор; отказ: «Недостаточно прав для управления потоком»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `plan` | object (поля — в Def, отпечаток 0136) | да | Предпросмотр обновления контента потока |
| `streamVersion` | integer | да | Версия потока, по которой построен план |
