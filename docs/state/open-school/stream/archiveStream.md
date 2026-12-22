<!-- dmg-core docs gen — не править -->

# Отправить поток в архив

Вид: UC (`useCase`) · id: `open-school/stream/archiveStream` · открыт человеку

Отправляет завершённый поток в архив; больше он не меняется.

Код: `platform/domain/src/stream/stream/uc/archive-stream.uc.ts`, `backend/stream/src/stream/uc/archive-stream.uc.ts`

## Связи

- → Отказывает ошибкой: [Поток уже находится в архиве.](errors.md#stream/STREAM_ALREADY_ARCHIVED), [В архив можно отправить только завершённый поток.](errors.md#stream/STREAM_NOT_COMPLETED), [Поток не найден](errors.md#stream/STREAM_NOT_FOUND)
- → Работает с агрегатом: [Поток](stream.md)
- ← Вызывает UC: [📁 В архив](../../openSchoolUi/streams/streamCard.md#archive)
- ← Выполняет: [Убирает поток в архив](../mentor-stream/index.md#archive)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canManage` — Ментор потока или администратор: `isStreamMentor` — Ментор потока или `isAdmin` — Администратор; отказ: «Недостаточно прав для управления потоком»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

### `output`

_Полей нет._
