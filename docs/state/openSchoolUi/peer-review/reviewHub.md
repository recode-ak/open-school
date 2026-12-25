<!-- dmg-core docs gen — не править -->

# 💬 Мои отзывы

Вид: Экран (`screen`) · id: `openSchoolUi/peer-review/reviewHub`

Открытые окна отзывов автора: карточка на кампанию с прогрессом, листание страницами.

Код: `platform/ui/src/peer-review/write-reviews/review-hub.screen.ts`, `frontend/peer-review/logic/src/write-reviews/review-hub.scode.ts`, `frontend/peer-review/chat/src/write-reviews/review-hub.view.ts`

## Связи

- → Читает UC: [Адресаты отзывов в кампании](../../open-school/peer-review/getCampaignRecipients.md), [Мои кампании отзывов](../../open-school/peer-review/getMyCampaigns.md), [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Отзывы](writeReviews.md)
- ← Ведёт на экран: [✍️ Написать отзывы](../learning/studyHub.md#writeReviews), [✍️ Написать отзывы](../mentoring/mentorStreams.md#writeReviews), [↩️ Мои отзывы](reviewCampaign.md#hub), [↩️ Мои отзывы](reviewGuide.md#hub), [↩️ Мои отзывы](reviewInput.md#hub)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 4 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="mainMenu"></a>↩️ Главное меню `openSchoolUi/peer-review/reviewHub/mainMenu` | Возврат в главное меню. | hint: Вернуться в главное меню |  |
| <a id="next"></a>След. ▶️ `openSchoolUi/peer-review/reviewHub/next` | Следующая страница хаба. | hint: Показать следующие окна |  |
| <a id="open"></a>Открыть окно `openSchoolUi/peer-review/reviewHub/open` | Кампания из строки хаба; при единственном адресате — сразу ввод отзыва. | hint: Откроется окно: список адресатов или ввод отзыва; input: { campaignId: string (uuid) } | → Ведёт на экран: [Окно отзывов](reviewCampaign.md), [Отзыв](reviewInput.md) |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/peer-review/reviewHub/prev` | Предыдущая страница хаба. | hint: Вернуться к предыдущим окнам |  |

## Свойства

- `hint`: Выбери окно и напиши отзыв, пока оно открыто
- `examples`: empty, student, completed, mixed, stopped, unnamedSubject, paged

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `page` | integer | да | Номер страницы хаба, с нуля |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `page` | integer | да | Фактический номер показанной страницы, с нуля |
| `pages` | integer | да | Число страниц (пустой хаб — одна пустая страница) |
| `cards` | object[] (поля — в Def, отпечаток fac6) | да | Карточки кампаний страницы |

### `exits`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Открываю главное меню."}]
```
