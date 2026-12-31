<!-- dmg-core docs gen — не править -->

# 📥 Отзывы

Вид: Экран (`screen`) · id: `openSchoolUi/profile/profileReviews`

Отзывы о человеке в одном потоке по его роли («как о студенте» — от ментора и соучеников, «как о менторе» — от студентов), по одному, новые сверху; видны только отзывы закрытых окон. Поток обязателен: по его полису и отбираются отзывы.

Код: `platform/ui/src/profile/shared/profile-reviews.screen.ts`, `frontend/profile/logic/src/shared/profile-reviews.scode.ts`, `frontend/profile/chat/src/shared/profile-reviews.view.ts`

## Связи

- → Читает UC: [Сказанное о людях](../../open-school/questionnaires/listPersonAnswers.md) (внешний модуль), [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Профиль](viewProfile.md), [Отзывы о человеке](viewReviews.md)
- ← Ведёт на экран: [📥 Отзывы](profileMentoring.md#reviews), [След. ▶️](profileReviews.md#next), [◀️ Пред.](profileReviews.md#prev), [📥 Отзывы](../streams/studentCard.md#reviews)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 5 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="history"></a>🕓 Прежний текст `openSchoolUi/profile/profileReviews/history` | Прежний текст отзыва и своего слова, по одному на странице. | hint: Посмотри, что было написано раньше | → Ведёт на экран: [🕓 Прежний текст](../peer-review/reviewHistory.md) |
| <a id="myReview"></a>✏️ Исправить или снять `openSchoolUi/profile/profileReviews/myReview` | Окно, где автор исправляет или снимает свои отзывы. | hint: Исправить или снять свой отзыв | → Ведёт на экран: [Окно отзывов](../peer-review/reviewCampaign.md) |
| <a id="next"></a>След. ▶️ `openSchoolUi/profile/profileReviews/next` | Следующий отзыв: тот же человек, поток и роль. | hint: Показать более ранний отзыв | → Ведёт на экран: [📥 Отзывы](profileReviews.md) |
| <a id="ownWord"></a>✍️ Дописать своё `openSchoolUi/profile/profileReviews/ownWord` | Своё слово адресата рядом с отзывами о нём. | hint: Добавь своё рядом с отзывами о тебе | → Ведёт на экран: [✍️ Дописать своё](../peer-review/reviewOwnWord.md) |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/profile/profileReviews/prev` | Предыдущий отзыв: тот же человек, поток и роль. | hint: Вернуться к более новому отзыву | → Ведёт на экран: [📥 Отзывы](profileReviews.md) |

## Свойства

- `hint`: Что пишут о человеке студенты и менторы
- `examples`: single, middle, revised, empty

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userId` | string (uuid) | да | Идентификатор человека, чьи отзывы показаны |
| `streamId` | string (uuid) | да | Идентификатор потока, в котором написаны отзывы |
| `role` | "student" \| "mentor" | да | роли адресата отзыва |
| `page` | integer | да | Номер карточки отзыва, с нуля |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `review` | object (поля — в Def, отпечаток 7680) | нет |  |
| `index` | integer | да | Фактический номер показанной карточки, с нуля |
| `total` | integer | да | Число отзывов о человеке в этом потоке и роли |
