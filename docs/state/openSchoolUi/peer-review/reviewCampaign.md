<!-- dmg-core docs gen — не править -->

# Окно отзывов

Вид: Экран (`screen`) · id: `openSchoolUi/peer-review/reviewCampaign`

Кому человек может написать, что уже записал и отправил ли: до «Готово» отзывы не видит никто. Отправленный отзыв отсюда исправляют и снимают.

## Связи

- → Перехватывает ошибку: `dmg-core/SERVICE_UNAVAILABLE`, [Об этом не спрашивали](../../open-school/questionnaires/errors.md#answer/ANSWER_NOT_ASKED) (внешний модуль), [Круг закрыт](../../open-school/questionnaires/errors.md#round/ROUND_CLOSED) (внешний модуль)
- → Читает UC: [Мой ответ в круге](../../open-school/questionnaires/getMyAnswer.md) (внешний модуль), [Круг целиком](../../open-school/questionnaires/getRound.md) (внешний модуль), [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Отзывы после потока](writeFateReviews.md), [Отзывы](writeReviews.md)
- ← Ведёт на экран: [Открыть окно](reviewHub.md#open), [↩️ К окну отзывов](reviewInput.md#toRound), [↩️ К окну отзывов](reviewRevision.md#toRound), [✍️ Отправить](reviewRevision.md#write), [🚫 Снять](reviewTakeBack.md#takeBack), [↩️ К окну отзывов](reviewTakeBack.md#toRound), [✍️ Написать отзыв](index.md#roundEndedTask/write), [✍️ Написать отзыв](index.md#roundLeftTask/write), [✏️ Исправить или снять](scopeReviews.md#myReview), [✏️ Исправить или снять](../profile/profileReviews.md#myReview), [✏️ Исправить или снять](../school/schoolReviews.md#myReview)
- ← Ведёт на экран: [Остались сутки](reviewLastDay.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 6 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="finish"></a>✅ Готово `openSchoolUi/peer-review/reviewCampaign/finish` | Отправляет всё записанное; исправить или снять отзыв можно и потом, но прежний текст останется виден. Повтор безвреден. | hint: Отправить отзывы: без этого их никто не увидит | → Вызывает UC: [Закончить ответ](../../open-school/questionnaires/finishAnswer.md) (внешний модуль) |
| <a id="hub"></a>↩️ Мои отзывы `openSchoolUi/peer-review/reviewCampaign/hub` | Все окна человека с первой страницы. | hint: К списку окон отзывов | → Ведёт на экран: [💬 Мои отзывы](reviewHub.md) |
| <a id="open"></a>Написать отзыв `openSchoolUi/peer-review/reviewCampaign/open` | Ввод отзыва человеку из строки списка. | hint: Откроется ввод отзыва выбранному человеку; input: { userId: string (uuid) } | → Ведёт на экран: [Отзыв](reviewInput.md) |
| <a id="revise"></a>✏️ Исправить `openSchoolUi/peer-review/reviewCampaign/revise` | Новый текст отправленного отзыва. | hint: Исправить отзыв: прежний текст останется виден; input: { userId: string (uuid) } | → Ведёт на экран: [Исправить отзыв](reviewRevision.md) |
| <a id="rewrite"></a>✍️ Написать `openSchoolUi/peer-review/reviewCampaign/rewrite` | Отзыв после «Готово»: впервые или заново вместо снятого. | hint: Написать отзыв: он уйдёт сразу; input: { userId: string (uuid) } | → Ведёт на экран: [Исправить отзыв](reviewRevision.md) |
| <a id="takeBack"></a>🚫 Снять `openSchoolUi/peer-review/reviewCampaign/takeBack` | К вопросу, снять ли отзыв об этом человеке. | hint: Снять отзыв: прежний текст останется виден; input: { userId: string (uuid) } | → Ведёт на экран: [Снять отзыв](reviewTakeBack.md) |

## Свойства

- `hint`: Напиши, кому хочешь, и нажми «Готово»
- `examples`: student, written, sent, opened, takenBack, left, leftStopped, mentor, mentorWritten, mentorSent, unnamed, closed, returned, missing

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `campaignId` | string (uuid) | да | Идентификатор строки спрошенного — чей это ответ в круге отзывов |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `status` | "open" \| "sent" \| "opened" \| "closed" \| "returned" \| "missing" | да | Окно: пишут; отправлено, ждём второго; отправлено, отзывы открыты; закрылось без «Готово»; закрыто возвратом студента; окна нет — кнопка прежняя или окно чужое |
| `campaign` | object (поля — в Def, отпечаток a68a) | нет | Окно; закрылось без «Готово» или его нет — поля нет |

### `notes`

```json
[{"name":"notFinished","label":"Не отправлено: часть школы не отвечает. Нажми «Готово» ещё раз через пару минут.","description":"polis не ответил на «Готово»; записанное цело."}]
```
