<!-- dmg-core docs gen — не править -->

# Окно отзывов

Вид: Экран (`screen`) · id: `openSchoolUi/peer-review/reviewCampaign`

О ком человек уже написал и о ком ещё может: написанное редактируют, пропущенное дописывают в любой день.

## Связи

- → Перехватывает ошибку: `dmg-core/SERVER_INTERNAL`, `dmg-core/SERVICE_UNAVAILABLE`
- → Читает UC: [Мой ответ в круге](../../open-school/questionnaires/getMyAnswer.md) (внешний модуль), [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Отзывы после потока](writeFateReviews.md), [Отзывы](writeReviews.md)
- ← Ведёт на экран: [Открыть окно](reviewHub.md#open), [⏭ Пропустить](reviewInput.md#finish), [✅ Отправить](reviewInput.md#send), [⏭ Пропустить](reviewInput.md#skip), [↩️ К окну отзывов](reviewInput.md#toRound), [✍️ Написать](reviewInput.md#write)
- ← Ведёт на экран: [Остался один день](reviewLastDay.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 3 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="hub"></a>↩️ Мои отзывы `openSchoolUi/peer-review/reviewCampaign/hub` | Все окна человека с первой страницы. | hint: К списку окон отзывов | → Ведёт на экран: [💬 Мои отзывы](reviewHub.md) |
| <a id="open"></a>✍️ Написать `openSchoolUi/peer-review/reviewCampaign/open` | Ввод отзыва человеку, о котором ещё не написано. | hint: Написать отзыв об этом человеке; input: { userId: string (uuid) } | → Ведёт на экран: [Отзыв](reviewInput.md) |
| <a id="revise"></a>✏️ Редактировать `openSchoolUi/peer-review/reviewCampaign/revise` | Ввод нового текста вместо записанного. | hint: Отредактировать или дополнить отзыв; input: { userId: string (uuid) } | → Ведёт на экран: [Отзыв](reviewInput.md) |

## Свойства

- `hint`: Напиши отзыв или отредактируй написанный
- `examples`: student, finished, skipped, left, leftStopped, mentor, mentorFinished, unnamed, closed, returned, missing

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `campaignId` | string (uuid) | да | Идентификатор строки спрошенного — чей это ответ в круге отзывов |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `status` | "open" \| "finished" \| "closed" \| "returned" \| "missing" | да | Окно: ждёт первого отзыва; ответ закончен — пишут остальным и редактируют; срок вышел без ответа; закрыто возвратом студента; окна нет — кнопка прежняя или окно чужое |
| `campaign` | object (поля — в Def, отпечаток 17f5) | нет | Окно; срок вышел без ответа или окна нет — поля нет |
