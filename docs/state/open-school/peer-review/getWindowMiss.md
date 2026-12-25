<!-- dmg-core docs gen — не править -->

# Мои отзывы в окне к закрытию

Вид: UC (`useCase`) · id: `open-school/peer-review/getWindowMiss` · открыт человеку

Роль автора в окне отзывов, поток и субъект окна, момент закрытия и сколько отзывов написано из положенных; видит автор окна.

Код: `platform/domain/src/peer-review/review-campaign/uc/get-window-miss.uc.ts`, `backend/peer-review/src/review-campaign/uc/get-window-miss.uc.ts`

## Связи

- → Отказывает ошибкой: [Кампания отзывов не найдена](errors.md#review-campaign/REVIEW_CAMPAIGN_NOT_FOUND)
- → Работает с агрегатом: [Кампания отзывов](review-campaign.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Окно отзывов закрылось](../../openSchoolUi/peer-review/reviewWindowClosed.md)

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
| `role` | "subject" \| "mentor" | да | роль автора окна: субъект или его ментор |
| `streamId` | string (uuid) | да | Идентификатор потока — скоупа окна |
| `subjectId` | string (uuid) | да | Идентификатор субъекта окна |
| `closedAt` | integer | да | Время закрытия окна |
| `written` | integer | да | Сколько отзывов автор написал в окне |
| `total` | integer | да | Сколько у автора адресатов |
