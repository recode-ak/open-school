<!-- dmg-core docs gen — не править -->

# 🕓 Прежний текст

Вид: Экран (`screen`) · id: `openSchoolUi/peer-review/reviewHistory`

Что в отзыве и в своём слове рядом с ним было раньше, по одному тексту на странице: чьё, до какого дня и что с ним стало; первым — то, что стоит сейчас, если на карточке ему могло не хватить места. Видно всем, когда окно отзывов закрыто.

Код: `platform/ui/src/peer-review/read-review-history/review-history.screen.ts`, `frontend/peer-review/logic/src/read-review-history/review-history.scode.ts`, `frontend/peer-review/chat/src/read-review-history/review-history.view.ts`

## Связи

- → Перехватывает ошибку: `dmg-core/SERVICE_UNAVAILABLE`, [Круга нет](../../open-school/questionnaires/errors.md#round/ROUND_NOT_FOUND) (внешний модуль)
- → Читает UC: [Круг целиком](../../open-school/questionnaires/getRound.md) (внешний модуль), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Прежний текст отзыва](readReviewHistory.md)
- ← Ведёт на экран: [🕓 Прежний текст](scopeReviews.md#history), [🕓 Прежний текст](../profile/profileReviews.md#history), [🕓 Прежний текст](../school/schoolReviews.md#history)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 3 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="next"></a>След. ▶️ `openSchoolUi/peer-review/reviewHistory/next` | Более ранний текст. | hint: Показать более ранний текст |  |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/peer-review/reviewHistory/prev` | Более новый текст. | hint: Вернуться к более новому тексту |  |
| <a id="toReviews"></a>💬 К отзывам `openSchoolUi/peer-review/reviewHistory/toReviews` | Отзывы того же потока. | hint: Вернуться к отзывам потока | → Ведёт на экран: [💬 Отзывы потока](scopeReviews.md) |

## Свойства

- `hint`: Посмотри, что было написано до правки
- `examples`: revised, erased, ownWord, whole, none, open, missing, longest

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
| `status` | "shown" \| "none" \| "open" \| "missing" | да | Текст показан; прежнего нет; окно ещё открыто; такого отзыва нет |  |
| `streamId` | string (uuid) | нет | Идентификатор потока; нет — отзыва нет |  |
| `closesAt` | integer | нет | Время когда окно закроется; нет — закрыто |  |
| `author` | string | нет | Имя автора отзыва; нет — имя не прочитано |  |
| `recipient` | string | нет | Имя того, о ком отзыв; нет — имя не прочитано |  |
| `entry` | object (поля — в Def, отпечаток 5772) | нет | Одно сказанное: на странице — одно | внутри: чувствительное |
| `index` | integer | да | Номер показанного текста, с нуля |  |
| `total` | integer | да | Сколько всего текстов |  |
