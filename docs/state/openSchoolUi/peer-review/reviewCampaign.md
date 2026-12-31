<!-- dmg-core docs gen — не править -->

# Окно отзывов

Вид: Экран (`screen`) · id: `openSchoolUi/peer-review/reviewCampaign`

Кому человек может написать, что уже записал и отправил ли: до «Готово» отзывы не видит никто.

## Связи

- → Перехватывает ошибку: `dmg-core/SERVICE_UNAVAILABLE`, [Об этом не спрашивали](../../open-school/questionnaires/errors.md#answer/ANSWER_NOT_ASKED) (внешний модуль), [Круг закрыт](../../open-school/questionnaires/errors.md#round/ROUND_CLOSED) (внешний модуль)
- → Читает UC: [Мой ответ в круге](../../open-school/questionnaires/getMyAnswer.md) (внешний модуль), [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Отзывы после потока](writeFateReviews.md), [Отзывы](writeReviews.md)
- ← Ведёт на экран: [Открыть окно](reviewHub.md#open), [✍️ Написать отзыв](index.md#roundEndedTask/write), [✍️ Написать отзыв](index.md#roundLeftTask/write)
- ← Ведёт на экран: [Остались сутки](reviewLastDay.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 3 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="finish"></a>✅ Готово `openSchoolUi/peer-review/reviewCampaign/finish` | Отправляет всё записанное; дальше переписать нельзя. Повтор безвреден. | hint: Отправить отзывы: без этого их никто не увидит | → Вызывает UC: [Закончить ответ](../../open-school/questionnaires/finishAnswer.md) (внешний модуль) |
| <a id="hub"></a>↩️ Мои отзывы `openSchoolUi/peer-review/reviewCampaign/hub` | Все окна человека с первой страницы. | hint: К списку окон отзывов | → Ведёт на экран: [💬 Мои отзывы](reviewHub.md) |
| <a id="open"></a>Написать отзыв `openSchoolUi/peer-review/reviewCampaign/open` | Ввод отзыва человеку из строки списка. | hint: Откроется ввод отзыва выбранному человеку; input: { userId: string (uuid) } | → Ведёт на экран: [Отзыв](reviewInput.md) |

## Свойства

- `hint`: Напиши, кому хочешь, и нажми «Готово»
- `examples`: student, written, sent, opened, left, leftStopped, mentor, mentorWritten, mentorSent, unnamed, closed, returned, missing

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `campaignId` | string (uuid) | да | Идентификатор строки спрошенного — чей это ответ в круге отзывов |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `status` | "open" \| "sent" \| "opened" \| "closed" \| "returned" \| "missing" | да | Окно: пишут; отправлено, ждём второго; отправлено, отзывы открыты; закрылось без «Готово»; закрыто возвратом студента; окна нет — кнопка прежняя или окно чужое |
| `campaign` | object (поля — в Def, отпечаток 07a2) | нет | Окно; закрылось без «Готово» или его нет — поля нет |

### `notes`

```json
[{"name":"notFinished","label":"Не отправлено: часть школы не отвечает. Нажми «Готово» ещё раз через пару минут.","description":"polis не ответил на «Готово»; записанное цело."}]
```
