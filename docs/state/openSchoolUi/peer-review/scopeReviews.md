<!-- dmg-core docs gen — не править -->

# 💬 Отзывы потока

Вид: Экран (`screen`) · id: `openSchoolUi/peer-review/scopeReviews`

Отзывы потока по одному, новые сверху: повод с потоком и сроком учёбы, дата, автор и адресат с ролью и статусом, сколько ответило, листание; изменён или снят, прежний текст и своё слово адресата. Видны отзывы только закрытых окон.

Код: `platform/ui/src/peer-review/read-scope-reviews/scope-reviews.screen.ts`, `frontend/peer-review/logic/src/read-scope-reviews/scope-reviews.scode.ts`, `frontend/peer-review/chat/src/read-scope-reviews/scope-reviews.view.ts`

## Связи

- → Читает UC: [Сказанное о людях](../../open-school/questionnaires/listPersonAnswers.md) (внешний модуль), [Состав потока](../../open-school/stream/getStreamMembers.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Отзывы потока](readScopeReviews.md)
- ← Ведёт на экран: [💬 К отзывам](reviewHistory.md#toReviews), [💬 К отзывам](reviewOwnWord.md#toReviews), [💬 Отзывы](../streams/streamCard.md#reviews)
- ← Ведёт на экран: [К отзыву дописали своё](ownReviewWord.md), [Новый отзыв](reviewReceived.md), [Отзыв изменён](reviewRevised.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 6 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="history"></a>🕓 Прежний текст `openSchoolUi/peer-review/scopeReviews/history` | Прежний текст отзыва и своего слова, по одному на странице. | hint: Посмотри, что было написано раньше | → Ведёт на экран: [🕓 Прежний текст](reviewHistory.md) |
| <a id="myReview"></a>✏️ Исправить или снять `openSchoolUi/peer-review/scopeReviews/myReview` | Окно, где автор исправляет или снимает свои отзывы. | hint: Исправить или снять свой отзыв | → Ведёт на экран: [Окно отзывов](reviewCampaign.md) |
| <a id="next"></a>След. ▶️ `openSchoolUi/peer-review/scopeReviews/next` | Следующий отзыв. | hint: Показать более ранний отзыв |  |
| <a id="ownWord"></a>✍️ Дописать своё `openSchoolUi/peer-review/scopeReviews/ownWord` | Своё слово адресата рядом с отзывами о нём. | hint: Добавь своё рядом с отзывами о тебе | → Ведёт на экран: [✍️ Дописать своё](reviewOwnWord.md) |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/peer-review/scopeReviews/prev` | Предыдущий отзыв. | hint: Вернуться к более новому отзыву |  |
| <a id="toStream"></a>⬅️ К потоку `openSchoolUi/peer-review/scopeReviews/toStream` | Возврат в карточку потока. | hint: Вернуться к карточке потока | → Ведёт на экран: [Карточка потока](../streams/streamCard.md) |

## Свойства

- `hint`: Прочитай, что участники потока написали друг о друге
- `examples`: empty, toMentor, toClassmate, toLeftStudent, revised, takenBack, longestOwnWord, unknownNames, longest

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `page` | integer | да | Номер карточки отзыва, с нуля |
| `reviewId` | string (uuid) | нет | Идентификатор отзыва из прежней ссылки; больше не ищется — открывается карточка по номеру |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `review` | object (поля — в Def, отпечаток 7680) | нет |  |
| `index` | integer | да | Фактический номер показанной карточки, с нуля |
| `total` | integer | да | Число отзывов потока |
