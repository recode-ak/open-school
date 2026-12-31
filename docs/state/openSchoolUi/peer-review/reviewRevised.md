<!-- dmg-core docs gen — не править -->

# Отзыв изменён

Вид: Уведомление (`notification`) · id: `openSchoolUi/peer-review/reviewRevised`

Адресату сообщают, что автор исправил отзыв о нём: поток, автор и кем он приходится. Прежний текст остаётся виден рядом с новым.

Код: `platform/ui/src/peer-review/shared/review-revised.notification.ts`, `frontend/peer-review/logic/src/shared/review-revised.ncode.ts`, `frontend/peer-review/chat/src/shared/review-revised.view.ts`

## Получатели

из payload события, поля `recipientId`

## Связи

- → Ведёт на экран: [💬 Отзывы потока](scopeReviews.md)
- → Уведомляется событием: [Отзыв изменён](../../open-school/peer-review/events.md#round-mark/revised)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: mentor, unread, long

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока |
| `name` | string | нет | Имя автора; нет — не найдено |
| `relation` | "mentor" \| "student" \| "classmate" | да | Кем автор приходится адресату |

### `linkLabels`

```json
{"openSchoolUi/peer-review/scopeReviews":"Читать отзывы"}
```
