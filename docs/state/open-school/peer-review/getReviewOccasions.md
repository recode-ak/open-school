<!-- dmg-core docs gen — не править -->

# Поводы отзывов

Вид: UC (`useCase`) · id: `open-school/peer-review/getReviewOccasions` · открыт человеку

Кампании отзывов по id: контекст, субъект, исход, ментор и момент итога — повод в карточке отзыва.

Код: `platform/domain/src/peer-review/review-campaign/uc/get-review-occasions.uc.ts`, `backend/peer-review/src/review-campaign/uc/get-review-occasions.uc.ts`

## Связи

- → Работает с агрегатом: [Кампания отзывов](review-campaign.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [💬 Отзывы потока](../../openSchoolUi/peer-review/scopeReviews.md), [📥 Отзывы](../../openSchoolUi/profile/profileReviews.md), [Отзывы о школе](../../openSchoolUi/school/schoolReviews.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `campaignIds` | string (uuid)[] | да | Кампании отзывов, повод которых нужен |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `occasions` | object[] (поля — в Def, отпечаток 2f9d) | да | Поводы найденных кампаний в порядке входа |
