<!-- dmg-core docs gen — не править -->

# 💬 Отзывы потока

Вид: Экран (`screen`) · id: `openSchoolUi/peer-review/scopeReviews`

Отзывы потока по одному: повод с потоком и сроком учёбы, дата, автор и адресат с ролью и статусом, листание.

Код: `platform/ui/src/peer-review/read-scope-reviews/scope-reviews.screen.ts`, `frontend/peer-review/logic/src/read-scope-reviews/scope-reviews.scode.ts`, `frontend/peer-review/chat/src/read-scope-reviews/scope-reviews.view.ts`

## Связи

- → Читает UC: [Поводы отзывов](../../open-school/peer-review/getReviewOccasions.md), [Отзывы скоупов](../../open-school/peer-review/listScopeReviews.md), [Поток](../../open-school/stream/getStream.md), [Состав потока](../../open-school/stream/getStreamMembers.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Отзывы потока](readScopeReviews.md)
- ← Ведёт на экран: [💬 Отзывы](../streams/streamCard.md#reviews)
- ← Ведёт на экран: [Новый отзыв](reviewReceived.md), [Отзыв переписан](reviewRewritten.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 3 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="next"></a>След. ▶️ `openSchoolUi/peer-review/scopeReviews/next` | Следующий отзыв. | hint: Показать более ранний отзыв |  |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/peer-review/scopeReviews/prev` | Предыдущий отзыв. | hint: Вернуться к более новому отзыву |  |
| <a id="toStream"></a>⬅️ К потоку `openSchoolUi/peer-review/scopeReviews/toStream` | Возврат в карточку потока. | hint: Вернуться к карточке потока | → Ведёт на экран: [Карточка потока](../streams/streamCard.md) |

## Свойства

- `hint`: Прочитай, что участники потока написали друг о друге
- `examples`: empty, toMentor, toClassmate, toStudent, unknownNames, longest

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `page` | integer | да | Номер карточки отзыва, с нуля |
| `reviewId` | string (uuid) | нет | Идентификатор отзыва, чью карточку открыть; номер тогда не важен |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `review` | object (поля — в Def, отпечаток 6911) | нет |  |
| `index` | integer | да | Фактический номер показанной карточки, с нуля |
| `total` | integer | да | Число отзывов потока |
