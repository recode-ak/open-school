<!-- dmg-core docs gen — не править -->

# 💬 Ответить

Вид: Экран (`screen`) · id: `openSchoolUi/peer-review/reviewOwnWord`

Тот, о ком написали отзывы, отвечает на них — одним текстом на все отзывы окна; его можно отредактировать.

Код: `platform/ui/src/peer-review/say-own-review-word/review-own-word.screen.ts`, `frontend/peer-review/logic/src/say-own-review-word/review-own-word.scode.ts`, `frontend/peer-review/chat/src/say-own-review-word/review-own-word.view.ts`

## Связи

- → Перехватывает ошибку: `dmg-core/SERVER_INTERNAL` (form: true), `dmg-core/SERVICE_UNAVAILABLE` (form: true), [Слишком много слов](../../open-school/questionnaires/errors.md#answer/ANSWER_TOO_LONG) (внешний модуль) (form: true), [О тебе здесь не говорили](../../open-school/questionnaires/errors.md#round/ROUND_NOTHING_ABOUT_YOU) (внешний модуль), [Круга нет](../../open-school/questionnaires/errors.md#round/ROUND_NOT_FOUND) (внешний модуль), [Круг ещё идёт](../../open-school/questionnaires/errors.md#round/ROUND_STILL_OPEN) (внешний модуль)
- → Читает UC: [Круг целиком](../../open-school/questionnaires/getRound.md) (внешний модуль), [Поток](../../open-school/stream/getStream.md)
- ← Включает: [Ответ на отзывы](sayOwnReviewWord.md)
- ← Ведёт на экран: [💬 Ответить](scopeReviews.md#ownWord), [💬 Ответить](../profile/profileReviews.md#ownWord), [💬 Ответить](../school/schoolReviews.md#ownWord)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 2 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="toReviews"></a>💬 К отзывам `openSchoolUi/peer-review/reviewOwnWord/toReviews` | Отзывы того же потока. | hint: Вернуться к отзывам потока | → Ведёт на экран: [💬 Отзывы потока](scopeReviews.md) |
| <a id="write"></a>💬 Ответить `openSchoolUi/peer-review/reviewOwnWord/write` | Ставит ответ рядом с отзывами; повтор сменяет его. | hint: Просто отправь текст сообщением; input: { text: string } | → Вызывает UC: [Ответить на отзывы о себе](../../open-school/peer-review/sayOwnReviewWord.md) |

## Свойства

- `hint`: Ответь на отзывы о тебе
- `primary`: write
- `examples`: first, said, longest, early, nothing, missing

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `roundId` | string (uuid) | да | Идентификатор круга в polis |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `status` | "ready" \| "early" \| "nothing" \| "missing" | да | Можно писать; окно ещё открыто; о человеке здесь не сказано; окна нет |  |
| `streamId` | string (uuid) | нет | Идентификатор потока; нет — окна нет |  |
| `title` | string | нет | Название потока; нет — сервис не ответил |  |
| `closesAt` | integer | нет | Время когда окно закроется; нет — закрыто |  |
| `currentText` | string | нет | Ответ, что стоит сейчас | чувствительное |

### `notes`

```json
[{"name":"said","label":"💬 Ответ записан. Его можно отредактировать или дополнить.","description":"Ответ записан, его видят все."},{"name":"refused","label":"Не записано: ответить здесь сейчас нельзя. Сохрани текст, если он ещё нужен.","description":"polis отказал: окно открыто или о человеке не сказано."}]
```
