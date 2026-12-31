<!-- dmg-core docs gen — не править -->

# К отзыву дописали своё

Вид: Уведомление (`notification`) · id: `openSchoolUi/peer-review/ownReviewWord`

Автору отзыва сообщают, что тот, о ком он написал, дописал рядом своё или изменил это: поток и имя. Сам отзыв не меняется.

Код: `platform/ui/src/peer-review/shared/own-review-word.notification.ts`, `frontend/peer-review/logic/src/shared/own-review-word.ncode.ts`, `frontend/peer-review/chat/src/shared/own-review-word.view.ts`

## Получатели

из payload события, поля `recipientId`

## Связи

- → Ведёт на экран: [💬 Отзывы потока](scopeReviews.md)
- → Уведомляется событием: [Рядом с отзывом дописали своё](../../open-school/peer-review/events.md#round-mark/ownWord)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: student, unread, long

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока |
| `name` | string | нет | Кто дописал; нет — не найден |

### `linkLabels`

```json
{"openSchoolUi/peer-review/scopeReviews":"Читать отзывы"}
```
