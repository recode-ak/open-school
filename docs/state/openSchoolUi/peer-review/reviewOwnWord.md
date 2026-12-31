<!-- dmg-core docs gen — не править -->

# ✍️ Дописать своё

Вид: Экран (`screen`) · id: `openSchoolUi/peer-review/reviewOwnWord`

Тот, о ком написали отзывы, ставит рядом своё слово — одно на все отзывы окна; его можно исправить и снять, прежнее остаётся видно.

Код: `platform/ui/src/peer-review/say-own-review-word/review-own-word.screen.ts`, `frontend/peer-review/logic/src/say-own-review-word/review-own-word.scode.ts`, `frontend/peer-review/chat/src/say-own-review-word/review-own-word.view.ts`

## Связи

- → Перехватывает ошибку: `dmg-core/SERVICE_UNAVAILABLE`, [Слишком много слов](../../open-school/questionnaires/errors.md#answer/ANSWER_TOO_LONG) (внешний модуль), [О тебе здесь не говорили](../../open-school/questionnaires/errors.md#round/ROUND_NOTHING_ABOUT_YOU) (внешний модуль), [Круга нет](../../open-school/questionnaires/errors.md#round/ROUND_NOT_FOUND) (внешний модуль), [Своего слова нет](../../open-school/questionnaires/errors.md#round/ROUND_NO_OWN_WORD) (внешний модуль), [Круг ещё идёт](../../open-school/questionnaires/errors.md#round/ROUND_STILL_OPEN) (внешний модуль)
- → Читает UC: [Круг целиком](../../open-school/questionnaires/getRound.md) (внешний модуль), [Поток](../../open-school/stream/getStream.md)
- ← Включает: [Своё слово рядом с отзывами](sayOwnReviewWord.md)
- ← Ведёт на экран: [✍️ Дописать своё](scopeReviews.md#ownWord), [✍️ Дописать своё](../profile/profileReviews.md#ownWord), [✍️ Дописать своё](../school/schoolReviews.md#ownWord)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 3 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="erase"></a>🚫 Снять `openSchoolUi/peer-review/reviewOwnWord/erase` | Снимает своё слово после подтверждения; прежний текст остаётся виден, написать заново можно. | hint: Снять своё слово: прежний текст останется виден; confirm: Твоё слово будет отмечено как снятое. Прежний текст останется виден всем.; confirmDescription: Написать заново можно в любой день. | → Вызывает UC: [Дописать своё к отзывам](../../open-school/peer-review/sayOwnReviewWord.md) |
| <a id="toReviews"></a>💬 К отзывам `openSchoolUi/peer-review/reviewOwnWord/toReviews` | Отзывы того же потока. | hint: Вернуться к отзывам потока | → Ведёт на экран: [💬 Отзывы потока](scopeReviews.md) |
| <a id="write"></a>✍️ Дописать `openSchoolUi/peer-review/reviewOwnWord/write` | Ставит своё слово рядом с отзывами; повтор сменяет его. | hint: Просто отправь текст сообщением; input: { text: string } | → Вызывает UC: [Дописать своё к отзывам](../../open-school/peer-review/sayOwnReviewWord.md) |

## Свойства

- `hint`: Добавь своё рядом с отзывами о тебе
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
| `currentText` | string | нет | Своё слово, что стоит сейчас | чувствительное |

### `notes`

```json
[{"name":"said","label":"Готово: твоё слово стоит рядом с отзывами.","description":"Слово записано, его видят все."},{"name":"erased","label":"Твоё слово снято, прежний текст остался виден.","description":"Слово отмечено снятым."},{"name":"notSaid","label":"Не знаем, записано ли: часть школы не отвечает. Сохрани текст и проверь через пару минут.","description":"polis не ответил: текст остался только у человека."},{"name":"full","label":"Больше исправить нельзя: прежних текстов слишком много. Снять своё слово можно.","description":"Своё слово с прежними текстами выросло до предела polis."},{"name":"refused","label":"Не записано: в этом окне дописать своё сейчас нельзя. Сохрани текст, если он ещё нужен.","description":"polis отказал: окно открыто или о человеке не сказано."},{"name":"notErased","label":"Не знаем, снято ли: часть школы не отвечает. Проверь через пару минут.","description":"polis не ответил на снятие."}]
```
