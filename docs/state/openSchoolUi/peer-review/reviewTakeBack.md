<!-- dmg-core docs gen — не править -->

# Снять отзыв

Вид: Экран (`screen`) · id: `openSchoolUi/peer-review/reviewTakeBack`

Вопрос перед снятием отправленного отзыва об одном человеке: отзыв отметят как снятый, прежний текст останется виден.

Код: `platform/ui/src/peer-review/shared/review-take-back.screen.ts`, `frontend/peer-review/logic/src/shared/review-take-back.scode.ts`, `frontend/peer-review/chat/src/shared/review-take-back.view.ts`

## Связи

- → Перехватывает ошибку: `dmg-core/SERVICE_UNAVAILABLE`, [Об этом не спрашивали](../../open-school/questionnaires/errors.md#answer/ANSWER_NOT_ASKED) (внешний модуль), [Ответ не закончен](../../open-school/questionnaires/errors.md#answer/ANSWER_NOT_FINISHED) (внешний модуль)
- → Читает UC: [Мой ответ в круге](../../open-school/questionnaires/getMyAnswer.md) (внешний модуль), [Круг целиком](../../open-school/questionnaires/getRound.md) (внешний модуль), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Отзывы после потока](writeFateReviews.md), [Отзывы](writeReviews.md)
- ← Ведёт на экран: [🚫 Снять](reviewCampaign.md#takeBack)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 2 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="takeBack"></a>🚫 Снять `openSchoolUi/peer-review/reviewTakeBack/takeBack` | Отмечает отзыв снятым; прежний текст остаётся виден, написать заново можно. | hint: Снять отзыв: прежний текст останется виден | → Вызывает UC: [Исправить отзыв](../../open-school/peer-review/reviseReview.md)<br>→ Ведёт на экран: [Окно отзывов](reviewCampaign.md) |
| <a id="toRound"></a>↩️ К окну отзывов `openSchoolUi/peer-review/reviewTakeBack/toRound` | Возврат в окно, отзыв не тронут. | hint: Вернуться к окну отзывов, ничего не меняя | → Ведёт на экран: [Окно отзывов](reviewCampaign.md) |

## Свойства

- `hint`: Снять отзыв: прежний текст останется виден
- `examples`: ask, unnamed, nothing, notSent, missing

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `campaignId` | string (uuid) | да | Идентификатор строки спрошенного — чей это ответ в круге отзывов |
| `recipientId` | string (uuid) | да | Идентификатор адресата отзыва |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `status` | "ready" \| "notSent" \| "missing" | да | Отзывы отправлены; «Готово» не нажато; окна нет или о человеке в нём не спрашивают |
| `name` | string | нет | Имя адресата; нет — не найдено |
| `recipientRole` | "mentor" \| "student" | нет | Роль адресата: ментор потока или студент |
| `isStanding` | boolean | да | Отзыв стоит; нет — снимать нечего |

### `notes`

```json
[{"name":"takenBack","label":"Отзыв снят. Прежний текст остался виден.","description":"Отзыв отмечен снятым."},{"name":"notTakenBack","label":"Не знаем, снят ли отзыв: часть школы не отвечает. Проверь через пару минут.","description":"polis не ответил на снятие."}]
```
