<!-- dmg-core docs gen — не править -->

# Отзыв

Вид: Экран (`screen`) · id: `openSchoolUi/peer-review/reviewInput`

Ввод отзыва одному человеку до «Готово»: текст можно переписать, и прежний никто не увидит.

## Связи

- → Перехватывает ошибку: `dmg-core/SERVICE_UNAVAILABLE`, [Ответ закончен](../../open-school/questionnaires/errors.md#answer/ANSWER_FINISHED) (внешний модуль), [Об этом не спрашивали](../../open-school/questionnaires/errors.md#answer/ANSWER_NOT_ASKED) (внешний модуль), [Круг закрыт](../../open-school/questionnaires/errors.md#round/ROUND_CLOSED) (внешний модуль)
- → Читает UC: [Мой ответ в круге](../../open-school/questionnaires/getMyAnswer.md) (внешний модуль), [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Отзывы после потока](writeFateReviews.md), [Отзывы](writeReviews.md)
- ← Ведёт на экран: [Написать отзыв](reviewCampaign.md#open)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 4 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="guide"></a>❔ Как писать отзыв `openSchoolUi/peer-review/reviewInput/guide` | Справка по отзыву. | hint: Короткие принципы честного и полезного отзыва | → Ведёт на экран: [Как писать отзыв](reviewGuide.md) |
| <a id="hub"></a>↩️ Мои отзывы `openSchoolUi/peer-review/reviewInput/hub` | Все окна человека с первой страницы. | hint: К списку окон отзывов | → Ведёт на экран: [💬 Мои отзывы](reviewHub.md) |
| <a id="toRound"></a>↩️ К окну отзывов `openSchoolUi/peer-review/reviewInput/toRound` | Окно, где отправленный отзыв исправляют и снимают. | hint: Исправить или снять отзыв можно в окне отзывов | → Ведёт на экран: [Окно отзывов](reviewCampaign.md) |
| <a id="write"></a>✍️ Написать `openSchoolUi/peer-review/reviewInput/write` | Записывает отзыв черновиком; повтор переписывает текст. | hint: Просто отправь текст отзыва сообщением; input: { text: string } | → Вызывает UC: [Сохранить ответ на вопрос](../../open-school/questionnaires/saveAnswer.md) (внешний модуль) |

## Свойства

- `hint`: Напиши отзыв — он уйдёт, когда нажмёшь «Готово»
- `primary`: write
- `examples`: toPeer, toMentor, toMentorLeft, mentorToStudent, rewrite, rewriteLong, untitled, sent, opened, closed, returned, missing, noRecipient

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `campaignId` | string (uuid) | да | Идентификатор строки спрошенного — чей это ответ в круге отзывов |
| `recipientId` | string (uuid) | да | Идентификатор адресата отзыва |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `status` | "open" \| "sent" \| "opened" \| "closed" \| "returned" \| "missing" \| "noRecipient" | да | Окно, как на его экране; ещё — о таком человеке здесь не спрашивают |  |
| `closesAt` | integer | нет | Время когда окно закроется, а у закрытого — закрылось |  |
| `review` | object (поля — в Def, отпечаток 7f1e) | нет |  | внутри: чувствительное |

### `exits`

```json
[{"name":"written","label":"📝 Отзыв записан","description":"Черновик записан: дальше — «Готово» в окне отзывов."}]
```

### `notes`

```json
[{"name":"notWritten","label":"Отзыв не записан: часть школы не отвечает. Сохрани текст и отправь его ещё раз через пару минут.","description":"polis не ответил: текст остался только у человека."}]
```
