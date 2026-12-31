<!-- dmg-core docs gen — не править -->

# Исправить отзыв

Вид: Экран (`screen`) · id: `openSchoolUi/peer-review/reviewRevision`

Новый текст отправленного отзыва одному человеку: исправить, написать впервые или заново вместо снятого. Прежний текст остаётся виден.

Код: `platform/ui/src/peer-review/shared/review-revision.screen.ts`, `frontend/peer-review/logic/src/shared/review-revision.scode.ts`, `frontend/peer-review/chat/src/shared/review-revision.view.ts`

## Связи

- → Перехватывает ошибку: `dmg-core/SERVICE_UNAVAILABLE`, [Об этом не спрашивали](../../open-school/questionnaires/errors.md#answer/ANSWER_NOT_ASKED) (внешний модуль), [Ответ не закончен](../../open-school/questionnaires/errors.md#answer/ANSWER_NOT_FINISHED) (внешний модуль), [Слишком много слов](../../open-school/questionnaires/errors.md#answer/ANSWER_TOO_LONG) (внешний модуль)
- → Читает UC: [Мой ответ в круге](../../open-school/questionnaires/getMyAnswer.md) (внешний модуль), [Круг целиком](../../open-school/questionnaires/getRound.md) (внешний модуль), [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Отзывы после потока](writeFateReviews.md), [Отзывы](writeReviews.md)
- ← Ведёт на экран: [✏️ Исправить](reviewCampaign.md#revise), [✍️ Написать](reviewCampaign.md#rewrite)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 3 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="guide"></a>❔ Как писать отзыв `openSchoolUi/peer-review/reviewRevision/guide` | Справка по отзыву. | hint: Короткие принципы честного и полезного отзыва | → Ведёт на экран: [Как писать отзыв](reviewGuide.md) |
| <a id="toRound"></a>↩️ К окну отзывов `openSchoolUi/peer-review/reviewRevision/toRound` | Окно, где видно, о ком написано. | hint: Вернуться к окну отзывов, ничего не меняя | → Ведёт на экран: [Окно отзывов](reviewCampaign.md) |
| <a id="write"></a>✍️ Отправить `openSchoolUi/peer-review/reviewRevision/write` | Ставит новый текст отзыва; прежний остаётся виден. | hint: Просто отправь новый текст отзыва сообщением; input: { text: string } | → Вызывает UC: [Исправить отзыв](../../open-school/peer-review/reviseReview.md)<br>→ Ведёт на экран: [Окно отзывов](reviewCampaign.md) |

## Свойства

- `hint`: Отправь новый текст: прежний останется виден
- `primary`: write
- `examples`: revise, waiting, again, first, notSent, missing

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `campaignId` | string (uuid) | да | Идентификатор строки спрошенного — чей это ответ в круге отзывов |
| `recipientId` | string (uuid) | да | Идентификатор адресата отзыва |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `status` | "ready" \| "notSent" \| "missing" | да | Отзывы отправлены; «Готово» не нажато; окна нет или о человеке в нём не спрашивают |  |
| `review` | object (поля — в Def, отпечаток 29c8) | нет |  | внутри: чувствительное |

### `notes`

```json
[{"name":"revised","label":"Готово: новый текст отзыва записан.","description":"Новый текст стоит, прежний виден рядом."},{"name":"notRevised","label":"Не знаем, записан ли отзыв: часть школы не отвечает. Сохрани текст и проверь через пару минут.","description":"polis не ответил: текст остался у человека."},{"name":"full","label":"Больше исправить нельзя: прежних текстов слишком много. Снять отзыв можно.","description":"Ответ с прежними текстами вырос до предела polis."}]
```
