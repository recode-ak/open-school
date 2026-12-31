<!-- dmg-core docs gen — не править -->

# Как писать отзыв

Вид: Экран (`screen`) · id: `openSchoolUi/peer-review/reviewGuide`

Справка по отзыву: что и как писать. Действий нет.

Код: `platform/ui/src/peer-review/shared/review-guide.screen.ts`, `frontend/peer-review/logic/src/shared/review-guide.scode.ts`, `frontend/peer-review/chat/src/shared/review-guide.view.ts`

## Связи

- ← Включает: [Отзывы после потока](writeFateReviews.md), [Отзывы](writeReviews.md)
- ← Ведёт на экран: [❔ Как писать отзыв](reviewInput.md#guide), [❔ Как писать отзыв](reviewRevision.md#guide)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 1 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="hub"></a>↩️ Мои отзывы `openSchoolUi/peer-review/reviewGuide/hub` | Хаб отзывов с первой страницы: выход из тупика, когда пути «Назад» нет. | hint: К списку окон отзывов | → Ведёт на экран: [💬 Мои отзывы](reviewHub.md) |

## Свойства

- `hint`: Короткие принципы честного и полезного отзыва
- `examples`: default

### `params`

_Полей нет._

Незнакомые поля — отказ.

### `data`

_Полей нет._
