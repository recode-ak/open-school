<!-- dmg-core docs gen — не править -->

# Отзывы о школе

Вид: Экран (`screen`) · id: `openSchoolUi/school/schoolReviews`

Отзывы студентов о менторах в потоках школы. Потоков больше ста — отзывы ста последних, и экран об этом говорит.

Код: `platform/ui/src/school/explore-school/school-reviews.screen.ts`, `frontend/school/logic/src/explore-school/school-reviews.scode.ts`, `frontend/school/chat/src/explore-school/school-reviews.view.ts`

## Связи

- → Читает UC: [Сказанное о людях](../../open-school/questionnaires/listPersonAnswers.md) (внешний модуль), [Потоки](../../open-school/stream/listStreams.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Знакомство со школой](exploreSchool.md)
- ← Ведёт на экран: [💬 Отзывы](schoolHub.md#reviews)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 5 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="myReview"></a>✏️ Редактировать `openSchoolUi/school/schoolReviews/myReview` | Ввод нового текста вместо своего отзыва. | hint: Отредактировать или дополнить свой отзыв | → Ведёт на экран: [Отзыв](../peer-review/reviewInput.md) |
| <a id="next"></a>След. ▶️ `openSchoolUi/school/schoolReviews/next` | Следующий отзыв. |  |  |
| <a id="ownWord"></a>💬 Ответить `openSchoolUi/school/schoolReviews/ownWord` | Ответ адресата рядом с отзывами о нём. | hint: Ответить на отзывы о тебе | → Ведёт на экран: [💬 Ответить](../peer-review/reviewOwnWord.md) |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/school/schoolReviews/prev` | Предыдущий отзыв. |  |  |
| <a id="whole"></a>🕓 Целиком `openSchoolUi/school/schoolReviews/whole` | Отзыв и ответ на него, которым не хватило места на карточке. | hint: Дочитать то, что не поместилось | → Ведёт на экран: [🕓 Целиком](../peer-review/wholeReview.md) |

## Свойства

- `examples`: answered, empty, single, middle, onlyLatest, unknownNames

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `page` | integer | да | Номер карточки отзыва, с нуля |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `review` | object (поля — в Def, отпечаток 8a52) | нет |  |
| `index` | integer | да | Фактический номер показанной карточки, с нуля |
| `total` | integer | да | Число отзывов о школе |
| `onlyLatest` | integer | нет | Отзывы только стольких последних потоков; нет — всех |
