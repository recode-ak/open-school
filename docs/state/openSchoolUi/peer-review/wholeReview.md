<!-- dmg-core docs gen — не править -->

# 🕓 Целиком

Вид: Экран (`screen`) · id: `openSchoolUi/peer-review/wholeReview`

Отзыв и ответ на него целиком, по одному тексту на странице: чьи и когда написаны. Видно всем, когда окно отзывов закрыто.

Код: `platform/ui/src/peer-review/read-whole-review/whole-review.screen.ts`, `frontend/peer-review/logic/src/read-whole-review/whole-review.scode.ts`, `frontend/peer-review/chat/src/read-whole-review/whole-review.view.ts`

## Связи

- → Перехватывает ошибку: `dmg-core/SERVICE_UNAVAILABLE`, [Круга нет](../../open-school/questionnaires/errors.md#round/ROUND_NOT_FOUND) (внешний модуль)
- → Читает UC: [Круг целиком](../../open-school/questionnaires/getRound.md) (внешний модуль), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Отзыв целиком](readWholeReview.md)
- ← Ведёт на экран: [🕓 Целиком](scopeReviews.md#whole), [🕓 Целиком](../profile/profileReviews.md#whole), [🕓 Целиком](../school/schoolReviews.md#whole)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 3 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="next"></a>След. ▶️ `openSchoolUi/peer-review/wholeReview/next` | Следующий текст. | hint: Показать ответ на отзыв |  |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/peer-review/wholeReview/prev` | Предыдущий текст. | hint: Вернуться к отзыву |  |
| <a id="toReviews"></a>💬 К отзывам `openSchoolUi/peer-review/wholeReview/toReviews` | Отзывы того же потока. | hint: Вернуться к отзывам потока | → Ведёт на экран: [💬 Отзывы потока](scopeReviews.md) |

## Свойства

- `hint`: Дочитай то, что не поместилось
- `examples`: review, ownWord, missing, longest

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `roundId` | string (uuid) | да | Идентификатор круга в polis |
| `askedId` | string (uuid) | да | Идентификатор строки спрошенного: чей отзыв |
| `personId` | string (uuid) | да | Идентификатор того, о ком отзыв |
| `page` | integer | да | Номер текста, с нуля |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `status` | "shown" \| "missing" | да | Текст показан; такого отзыва нет |  |
| `streamId` | string (uuid) | нет | Идентификатор потока; нет — отзыва нет |  |
| `author` | string | нет | Имя автора отзыва; нет — имя не прочитано |  |
| `recipient` | string | нет | Имя того, о ком отзыв; нет — имя не прочитано |  |
| `entry` | object (поля — в Def, отпечаток 46da) | нет | Один текст целиком: на странице — один | внутри: чувствительное |
| `index` | integer | да | Номер показанного текста, с нуля |  |
| `total` | integer | да | Сколько всего текстов |  |
