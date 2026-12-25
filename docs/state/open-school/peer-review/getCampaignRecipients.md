<!-- dmg-core docs gen — не править -->

# Адресаты отзывов в кампании

Вид: UC (`useCase`) · id: `open-school/peer-review/getCampaignRecipients` · открыт человеку

Адресаты отзывов автора в окне кампании с отметкой «мой отзыв уже есть», роль автора, ментор, исход субъекта и остаток окна.

Код: `platform/domain/src/peer-review/review-campaign/uc/get-campaign-recipients.uc.ts`, `backend/peer-review/src/review-campaign/uc/get-campaign-recipients.uc.ts`

## Связи

- → Отказывает ошибкой: [Кампания отзывов не найдена](errors.md#review-campaign/REVIEW_CAMPAIGN_NOT_FOUND)
- → Работает с агрегатом: [Кампания отзывов](review-campaign.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Окно отзывов](../../openSchoolUi/peer-review/reviewCampaign.md), [💬 Мои отзывы](../../openSchoolUi/peer-review/reviewHub.md), [Отзыв](../../openSchoolUi/peer-review/reviewInput.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: `isWindowAuthor` — Автор окна; отказ: «Работать с окном отзывов могут только его субъект и ментор потока.»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `campaignId` | string (uuid) | да | Идентификатор кампании |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `campaignId` | string (uuid) | да | Идентификатор кампании |
| `context` | "stream_fate" | да | контекст кампании |
| `myRole` | "subject" \| "mentor" | да | роль автора окна: субъект или его ментор |
| `mentorId` | string (uuid) | да | Идентификатор ментора потока |
| `subjectOutcome` | "completed_passed" \| "completed_not_passed" \| "dropped" \| "never_started" | да | исход судьбы студента |
| `daysLeft` | integer | да | Остаток окна в днях (0 — окно закрыто) |
| `recipients` | object[] (поля — в Def, отпечаток f015) | да | Адресаты автора в порядке показа |
