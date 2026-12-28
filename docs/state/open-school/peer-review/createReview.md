<!-- dmg-core docs gen — не править -->

# Написать отзыв

Вид: UC (`useCase`) · id: `open-school/peer-review/createReview` · открыт человеку

Записывает отзыв автора окна об адресате; повтор той же пары перезаписывает текст. Написано всем — задача автора сначала закрывается в polis: он молчит — отзыв не записан.

Код: `platform/domain/src/peer-review/review/uc/create-review.uc.ts`, `backend/peer-review/src/review/uc/create-review.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль)
- → Проверяет правило: [Адресат допустим для роли автора](review.md#recipientAllowed), [Окно кампании открыто](review.md#windowOpen)
- → Публикует: [Отзыв записан впервые](events.md#review/created), [Текст отзыва заменён](events.md#review/rewritten)
- → Отказывает ошибкой: [Адресат недоступен по политике для роли автора](errors.md#review/REVIEW_RECIPIENT_NOT_ALLOWED), [Возможность оставлять отзывы закрыта: срок кампании истёк](errors.md#review/REVIEW_WINDOW_CLOSED), [Кампания отзывов не найдена](errors.md#review-campaign/REVIEW_CAMPAIGN_NOT_FOUND)
- → Работает с агрегатом: [Отзыв](review.md)
- ← Вызывает UC: [✍️ Написать](../../openSchoolUi/peer-review/reviewInput.md#write)
- ← Выполняет: [Пишут отзывы](../review/index.md#writing)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `isCampaignAuthor` — Автор окна кампании; отказ: «Писать отзывы в окне могут только его субъект и ментор потока.»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `campaignId` | string (uuid) | да | Идентификатор кампании отзывов |
| `recipientId` | string (uuid) | да | Идентификатор адресата отзыва |
| `text` | string | да | Текст отзыва (10–3500 символов) |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `reviewId` | string (uuid) | да | Идентификатор отзыва |
| `campaignId` | string (uuid) | да | Идентификатор кампании отзывов |
| `recipientId` | string (uuid) | да | Идентификатор адресата отзыва |
