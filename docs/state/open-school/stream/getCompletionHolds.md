<!-- dmg-core docs gen — не править -->

# Что держит завершение потока

Вид: UC (`useCase`) · id: `open-school/stream/getCompletionHolds` · открыт человеку

Мешают ли завершить поток открытые дела его полиса. Ждут только отзывы — кого и до какого дня, что-то ещё — названия задач. Студентов без итога и заявки отдаёт getStream. polis молчит — отказ «сервис недоступен».

Код: `platform/domain/src/stream/stream/uc/get-completion-holds.uc.ts`, `backend/stream/src/stream/uc/get-completion-holds.uc.ts`

## Связи

- → Вызывает UC: [Задачи полиса](../projects/listTasks.md) (внешний модуль)
- → Отказывает ошибкой: [Полиса нет](../polis/errors.md#polis/POLIS_NOT_FOUND) (внешний модуль), [Поток не найден](errors.md#stream/STREAM_NOT_FOUND)
- → Работает с агрегатом: [Поток](stream.md)
- ← Читает UC: [Карточка потока](../../openSchoolUi/streams/streamCard.md)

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
| `held` | boolean | да | Завершить нельзя: в полисе потока есть открытые дела |
| `reviews` | object (поля — в Def, отпечаток 3f6f) | нет | Держат одни отзывы; держит что-то ещё — поля нет |
| `tasks` | string[] | нет | Открытые задачи полиса, кроме отзывов; нет их — нет поля |
