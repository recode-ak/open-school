<!-- dmg-core docs gen — не править -->

# Мои кампании отзывов

Вид: UC (`useCase`) · id: `open-school/peer-review/getMyCampaigns` · открыт человеку

Живые кампании отзывов, где пользователь — субъект окна или ментор потока: роль, как кончилась учёба, остаток окна и прогресс отзывов.

Код: `platform/domain/src/peer-review/review-campaign/uc/get-my-campaigns.uc.ts`, `backend/peer-review/src/review-campaign/uc/get-my-campaigns.uc.ts`

## Связи

- → Работает с агрегатом: [Кампания отзывов](review-campaign.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [🎓 Моя учёба](../../openSchoolUi/learning/studyHub.md), [📋 Мои потоки](../../openSchoolUi/mentoring/mentorStreams.md), [Отзыв о подопечном](../../openSchoolUi/peer-review/index.md#mentorReviewTask), [Окно отзывов](../../openSchoolUi/peer-review/reviewCampaign.md), [💬 Мои отзывы](../../openSchoolUi/peer-review/reviewHub.md), [Отзыв](../../openSchoolUi/peer-review/reviewInput.md), [Отзывы после потока](../../openSchoolUi/peer-review/index.md#subjectReviewsTask)

## Свойства

- `type`: query
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `filter` | object (поля — в Def, отпечаток dd5d) | нет | Сужение выборки по контексту и скоупу |

### `output`

Массив:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `campaignId` | string (uuid) | да | Идентификатор кампании |
| `context` | "stream_fate" | да | контекст кампании |
| `scopeId` | string (uuid) | да | Идентификатор скоупа кампании |
| `subjectId` | string (uuid) | да | Идентификатор субъекта окна |
| `myRole` | "subject" \| "mentor" | да | роль автора окна: субъект или его ментор |
| `expiresAt` | integer | да | Время закрытия окна |
| `subjectOutcome` | "completed_passed" \| "completed_not_passed" \| "dropped" \| "never_started" | да | исход судьбы студента |
| `moduleOutcome` | "advanced" \| "not_advanced" \| "unfinished" | нет | итог модуля на момент открытия окна «завершил»; у прежних окон нет |
| `leftBy` | "self" \| "stopped" | нет | Кто закончил учёбу в окне «ушёл»: сам или «перестал учиться»; у прежних окон нет |
| `daysLeft` | integer | да | Остаток окна в днях (0 — окно закрыто) |
| `progress` | object (поля — в Def, отпечаток 54b1) | да | Прогресс отзывов: написано из положенных |
