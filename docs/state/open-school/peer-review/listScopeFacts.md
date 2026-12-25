<!-- dmg-core docs gen — не править -->

# Факты отзывов скоупа

Вид: UC (`useCase`) · id: `open-school/peer-review/listScopeFacts` · открыт человеку

Есть ли в скоупе отзывы и сколько их.

Код: `platform/domain/src/peer-review/review/uc/list-scope-facts.uc.ts`, `backend/peer-review/src/review/uc/list-scope-facts.uc.ts`

## Связи

- → Работает с агрегатом: [Отзыв](review.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Карточка потока](../../openSchoolUi/streams/streamCard.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `scopeId` | string (uuid) | да | Идентификатор скоупа |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `hasReviews` | boolean | да | в скоупе есть отзывы |
| `reviewsCount` | integer | да | Число отзывов скоупа |
