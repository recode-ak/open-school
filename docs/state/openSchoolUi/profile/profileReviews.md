<!-- dmg-core docs gen — не править -->

# 📥 Отзывы

Вид: Экран (`screen`) · id: `openSchoolUi/profile/profileReviews`

Отзывы о человеке в одном потоке по роли адресата («как о студенте» или «как о менторе»), по одному, новые сверху: всегда `listReviewsAbout` с `userId`, потоком и ролью — для своих и чужих один путь. Шапка: сколько отзывов; повод, поток, ментор и имена — для показанной карточки. Читаются обязательно список, повод и имена; поток (`getStream`) декоративен — без него карточка короче, а промолчал сервис потоков — на месте названия «данные не получены».

Код: `platform/ui/src/profile/shared/profile-reviews.screen.ts`, `frontend/profile/logic/src/shared/profile-reviews.scode.ts`, `frontend/profile/chat/src/shared/profile-reviews.view.ts`

## Связи

- → Читает UC: [Поводы отзывов](../../open-school/peer-review/getReviewOccasions.md), [Отзывы о человеке](../../open-school/peer-review/listReviewsAbout.md), [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Профиль](viewProfile.md), [Отзывы о человеке](viewReviews.md)
- ← Ведёт на экран: [📥 Отзывы](profileMentoring.md#reviews), [След. ▶️](profileReviews.md#next), [◀️ Пред.](profileReviews.md#prev), [📥 Отзывы](../streams/studentCard.md#reviews)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 2 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="next"></a>След. ▶️ `openSchoolUi/profile/profileReviews/next` | Следующий отзыв: тот же человек, поток и роль. | hint: Показать более ранний отзыв | → Ведёт на экран: [📥 Отзывы](profileReviews.md) |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/profile/profileReviews/prev` | Предыдущий отзыв: тот же человек, поток и роль. | hint: Вернуться к более новому отзыву | → Ведёт на экран: [📥 Отзывы](profileReviews.md) |

## Свойства

- `hint`: Что пишут о человеке студенты и менторы
- `examples`: single, middle, streamSilent, empty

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
| `review` | object (поля — в Def, отпечаток b762) | нет |  |
| `index` | integer | да | Фактический номер показанной карточки, с нуля |
| `total` | integer | да | Число отзывов о человеке в этом потоке и роли |
