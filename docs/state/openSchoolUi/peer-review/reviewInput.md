<!-- dmg-core docs gen — не править -->

# Отзыв

Вид: Экран (`screen`) · id: `openSchoolUi/peer-review/reviewInput`

Отзыв одному человеку: написать, отредактировать или пропустить. Первым пишут о менторе (ментор — о студенте), о соучениках — после, по одному.

## Связи

- → Перехватывает ошибку: `dmg-core/SERVER_INTERNAL` (form: true), `dmg-core/SERVICE_UNAVAILABLE` (form: true), [Об этом не спрашивали](../../open-school/questionnaires/errors.md#answer/ANSWER_NOT_ASKED) (внешний модуль), [Ответ не закончен](../../open-school/questionnaires/errors.md#answer/ANSWER_NOT_FINISHED) (внешний модуль), [Слишком много слов](../../open-school/questionnaires/errors.md#answer/ANSWER_TOO_LONG) (внешний модуль) (form: true), [Круг закрыт](../../open-school/questionnaires/errors.md#round/ROUND_CLOSED) (внешний модуль)
- → Читает UC: [Мой ответ в круге](../../open-school/questionnaires/getMyAnswer.md) (внешний модуль), [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Отзывы после потока](writeFateReviews.md), [Отзывы](writeReviews.md)
- ← Ведёт на экран: [✍️ Написать](reviewCampaign.md#open), [✏️ Редактировать](reviewCampaign.md#revise), [⏭ Пропустить](reviewInput.md#finish), [✅ Отправить](reviewInput.md#send), [⏭ Пропустить](reviewInput.md#skip), [✍️ Написать](reviewInput.md#write), [✍️ Написать отзыв](index.md#roundEndedTask/write), [✍️ Написать отзыв](index.md#roundLeftTask/write), [✏️ Редактировать](scopeReviews.md#myReview), [✏️ Редактировать](../profile/profileReviews.md#myReview), [✏️ Редактировать](../school/schoolReviews.md#myReview)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 7 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="finish"></a>⏭ Пропустить `openSchoolUi/peer-review/reviewInput/finish` | Ответ закончен без отзыва о менторе, а у ментора — о студенте; написать можно и потом. | hint: Не писать сейчас: написать можно и потом | → Вызывает UC: [Закончить ответ](../../open-school/questionnaires/finishAnswer.md) (внешний модуль)<br>→ Ведёт на экран: [Окно отзывов](reviewCampaign.md), [Отзыв](reviewInput.md) |
| <a id="guide"></a>❔ Как писать отзыв `openSchoolUi/peer-review/reviewInput/guide` | Справка по отзыву. | hint: Короткие принципы честного и полезного отзыва | → Ведёт на экран: [Как писать отзыв](reviewGuide.md) |
| <a id="hub"></a>↩️ Мои отзывы `openSchoolUi/peer-review/reviewInput/hub` | Все окна человека с первой страницы. | hint: К списку окон отзывов | → Ведёт на экран: [💬 Мои отзывы](reviewHub.md) |
| <a id="send"></a>✅ Отправить `openSchoolUi/peer-review/reviewInput/send` | Отзыв записался, а ответ закончить не вышло: заканчивает его с этим текстом. | hint: Отправить этот текст как есть | → Вызывает UC: [Закончить ответ](../../open-school/questionnaires/finishAnswer.md) (внешний модуль)<br>→ Ведёт на экран: [Окно отзывов](reviewCampaign.md), [Отзыв](reviewInput.md) |
| <a id="skip"></a>⏭ Пропустить `openSchoolUi/peer-review/reviewInput/skip` | К следующему человеку, а после последнего — к окну. | hint: Не писать о нём сейчас: написать можно и потом | → Ведёт на экран: [Окно отзывов](reviewCampaign.md), [Отзыв](reviewInput.md) |
| <a id="toRound"></a>↩️ К окну отзывов `openSchoolUi/peer-review/reviewInput/toRound` | Окно, где видно, о ком написано. | hint: Посмотреть, о ком уже написано | → Ведёт на экран: [Окно отзывов](reviewCampaign.md) |
| <a id="write"></a>✍️ Написать `openSchoolUi/peer-review/reviewInput/write` | Записывает отзыв; повтор ставит новый текст вместо прежнего. Первый отзыв заканчивает ответ. Дальше — следующий человек, а после последнего — окно. | hint: Просто отправь текст отзыва сообщением; input: { text: string } | → Вызывает UC: [Написать или отредактировать отзыв](../../open-school/peer-review/writeReview.md)<br>→ Ведёт на экран: [Окно отзывов](reviewCampaign.md), [Отзыв](reviewInput.md) |

## Свойства

- `hint`: Напиши отзыв или пропусти
- `primary`: write
- `examples`: toMentor, toMentorLeft, mentorToStudent, toPeer, unsent, edit, editLong, untitled, mentorFirst, closed, returned, missing, noRecipient

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `campaignId` | string (uuid) | да | Идентификатор строки спрошенного — чей это ответ в круге отзывов |
| `recipientId` | string (uuid) | да | Идентификатор адресата отзыва |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `status` | "open" \| "finished" \| "closed" \| "returned" \| "missing" \| "mentorFirst" \| "noRecipient" | да | Окно, как на его экране; ещё — о соученике пишут после ментора; о таком человеке здесь не спрашивают |  |
| `closesAt` | integer | нет | Время когда окно закроется, а у закрытого — закрылось |  |
| `review` | object (поля — в Def, отпечаток 93e7) | нет |  | внутри: чувствительное |
| `nextId` | string (uuid) | нет | Идентификатор следующего, о ком ещё не написано; нет — этот последний |  |

### `notes`

```json
[{"name":"written","label":"📝 Отзыв записан. Его можно отредактировать или дополнить.","description":"Отзыв записан; прочёл ли его адресат, экран не обещает."},{"name":"notNow","label":"Сейчас не получилось. Попробуй ещё раз через несколько минут.","description":"polis не ответил: повтор доведёт до конца."}]
```
