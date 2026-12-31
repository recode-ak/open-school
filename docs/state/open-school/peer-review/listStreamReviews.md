<!-- dmg-core docs gen — не править -->

# Отзывы потока

Вид: UC (`useCase`) · id: `open-school/peer-review/listStreamReviews`

Что участники потока написали друг о друге: кто, о ком, когда, по какому поводу и сколько ответило. Только из закрытых кругов: пока круг открыт, его отзывов не видит никто. Имена — отдельным чтением. Длинный список — страницами.

Код: `platform/domain/src/peer-review/round-mark/uc/list-stream-reviews.uc.ts`, `backend/peer-review/src/round-mark/uc/list-stream-reviews.uc.ts`

## Связи

- → Вызывает UC: [Сказанное о людях](../questionnaires/listPersonAnswers.md) (внешний модуль), [Состав потока](../stream/getStreamMembers.md)
- → Отказывает ошибкой: [Поток не найден](../stream/errors.md#stream/STREAM_NOT_FOUND)
- → Работает с агрегатом: [Отметка о круге отзывов](round-mark.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `offset` | integer | нет | С какого отзыва: next прошлого ответа; нет — с начала |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `reviews` | object[] (поля — в Def, отпечаток 1db8) | да | Новые сверху |
| `total` | integer | да | Сколько отзывов всего, на всех страницах; снятые — тоже |
| `next` | integer | нет | offset следующей страницы; нет — это последняя |
| `skipped` | integer | да | Сколько самых давних потоков или записавшихся не просмотрено: ищем в ста. 0 — ответ полный, иначе скажи об этом |
