<!-- dmg-core docs gen — не править -->

# Мой отзыв адресату

Вид: UC (`useCase`) · id: `open-school/peer-review/getMyReview` · открыт человеку

Текст моего отзыва адресату в кампании, если он уже написан.

Код: `platform/domain/src/peer-review/review/uc/get-my-review.uc.ts`, `backend/peer-review/src/review/uc/get-my-review.uc.ts`

## Связи

- → Работает с агрегатом: [Отзыв](review.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Отзыв](../../openSchoolUi/peer-review/reviewInput.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `campaignId` | string (uuid) | да | Идентификатор кампании отзывов |
| `recipientId` | string (uuid) | да | Идентификатор адресата отзыва |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `found` | boolean | да | отзыв найден |
| `text` | string | нет | Текст отзыва |
