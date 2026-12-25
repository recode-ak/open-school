<!-- dmg-core docs gen — не править -->

# Окно отзывов

Вид: Экран (`screen`) · id: `openSchoolUi/peer-review/reviewCampaign`

Кампания отзывов: прогресс автора и список адресатов, о ком можно написать.

Код: `platform/ui/src/peer-review/shared/review-campaign.screen.ts`, `frontend/peer-review/logic/src/shared/review-campaign.scode.ts`, `frontend/peer-review/chat/src/shared/review-campaign.view.ts`

## Связи

- → Читает UC: [Адресаты отзывов в кампании](../../open-school/peer-review/getCampaignRecipients.md), [Мои кампании отзывов](../../open-school/peer-review/getMyCampaigns.md), [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Отзывы после потока](writeFateReviews.md), [Отзывы](writeReviews.md)
- ← Ведёт на экран: [Открыть окно](reviewHub.md#open), [✍️ Написать отзыв](index.md#subjectReviewsTask/write)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 2 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="hub"></a>↩️ Мои отзывы `openSchoolUi/peer-review/reviewCampaign/hub` | Хаб отзывов с первой страницы: выход из тупика, когда пути «Назад» нет. | hint: К списку окон отзывов | → Ведёт на экран: [💬 Мои отзывы](reviewHub.md) |
| <a id="open"></a>Написать отзыв `openSchoolUi/peer-review/reviewCampaign/open` | Ввод отзыва адресату из строки списка. | hint: Откроется ввод отзыва выбранному человеку; input: { userId: string (uuid) } | → Ведёт на экран: [Отзыв](reviewInput.md) |

## Свойства

- `hint`: Выбери, о ком расскажешь, пока окно открыто
- `examples`: student, unnamed, dropped, neverStarted, mentor, mentorDropped, stopped, neverStartedStopped, mentorStopped, closed, missing

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `campaignId` | string (uuid) | да | Идентификатор кампании |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `status` | "open" \| "closed" \| "missing" | да | Окно: открыто, закрыто или кампании нет (в том числе чужая — отказ доступа неотличим) |
| `campaign` | object (поля — в Def, отпечаток 93f3) | нет |  |
