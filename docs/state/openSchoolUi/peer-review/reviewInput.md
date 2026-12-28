<!-- dmg-core docs gen — не править -->

# Отзыв

Вид: Экран (`screen`) · id: `openSchoolUi/peer-review/reviewInput`

Ввод отзыва адресату в окне кампании, в том числе перезапись прежнего текста.

Код: `platform/ui/src/peer-review/shared/review-input.screen.ts`, `frontend/peer-review/logic/src/shared/review-input.scode.ts`, `frontend/peer-review/chat/src/shared/review-input.view.ts`

## Связи

- → Перехватывает ошибку: `dmg-core/SERVICE_UNAVAILABLE`, [Адресат недоступен по политике для роли автора](../../open-school/peer-review/errors.md#review/REVIEW_RECIPIENT_NOT_ALLOWED), [Возможность оставлять отзывы закрыта: срок кампании истёк](../../open-school/peer-review/errors.md#review/REVIEW_WINDOW_CLOSED), [Кампания отзывов не найдена](../../open-school/peer-review/errors.md#review-campaign/REVIEW_CAMPAIGN_NOT_FOUND)
- → Читает UC: [Адресаты отзывов в кампании](../../open-school/peer-review/getCampaignRecipients.md), [Мои кампании отзывов](../../open-school/peer-review/getMyCampaigns.md), [Мой отзыв адресату](../../open-school/peer-review/getMyReview.md), [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Отзывы после потока](writeFateReviews.md), [Отзыв о подопечном](writeMenteeReview.md), [Отзывы](writeReviews.md)
- ← Ведёт на экран: [✍️ Написать отзыв](index.md#mentorReviewTask/write), [Написать отзыв](reviewCampaign.md#open), [Открыть окно](reviewHub.md#open)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 3 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="guide"></a>❔ Как писать отзыв `openSchoolUi/peer-review/reviewInput/guide` | Справка по отзыву. | hint: Короткие принципы честного и полезного отзыва | → Ведёт на экран: [Как писать отзыв](reviewGuide.md) |
| <a id="hub"></a>↩️ Мои отзывы `openSchoolUi/peer-review/reviewInput/hub` | Хаб отзывов с первой страницы: выход из тупика, когда пути «Назад» нет. | hint: К списку окон отзывов | → Ведёт на экран: [💬 Мои отзывы](reviewHub.md) |
| <a id="write"></a>✍️ Написать `openSchoolUi/peer-review/reviewInput/write` | Записывает отзыв адресату; повтор перезаписывает текст. | hint: Просто отправь текст отзыва сообщением; input: { text: string } | → Вызывает UC: [Написать отзыв](../../open-school/peer-review/createReview.md) |

## Свойства

- `hint`: Напиши отзыв — его видят все в школе, с твоим именем
- `primary`: write
- `examples`: toPeer, toMentorCompleted, toMentorDropped, toMentorNeverStarted, mentorToStudent, rewrite, rewriteUnnamed, rewriteLong, untitled, closed, missing, noRecipient

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `campaignId` | string (uuid) | да | Идентификатор кампании |
| `recipientId` | string (uuid) | да | Идентификатор адресата отзыва |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `status` | "open" \| "closed" \| "missing" \| "noRecipient" | да | Ввод: открыт, окно закрыто, кампании нет или адресата нет в списке |
| `review` | object (поля — в Def, отпечаток 4285) | нет |  |

### `exits`

```json
[{"name":"sent","label":"✅ Отзыв отправлен","description":"Адресату пришло уведомление."},{"name":"updated","label":"✏️ Отзыв обновлён","description":"Новый текст заменил прежний — адресату пришло уведомление."},{"name":"unchanged","label":"✏️ Отзыв не изменился","description":"Текст тот же — адресату ничего не пришло."}]
```

### `notes`

```json
[{"name":"notSent","label":"Отзыв не отправлен: часть школы не отвечает. Сохрани текст и отправь его ещё раз через пару минут.","description":"Последний отзыв закрывает дело в polis, а он не ответил: отзыв не записан, текст остался только у человека."}]
```
