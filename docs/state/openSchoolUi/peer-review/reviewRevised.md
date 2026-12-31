<!-- dmg-core docs gen — не править -->

# Отзыв изменён

Вид: Уведомление (`notification`) · id: `openSchoolUi/peer-review/reviewRevised`

Адресату сообщают, что автор исправил отзыв о нём или написал новый после закрытия окна: поток, автор и кем он приходится. Прежний текст, если был, остаётся виден рядом.

Код: `platform/ui/src/peer-review/shared/review-revised.notification.ts`, `frontend/peer-review/logic/src/shared/review-revised.ncode.ts`, `frontend/peer-review/chat/src/shared/review-revised.view.ts`

## Получатели

из payload события, поля `recipientId`

## Связи

- → Ведёт на экран: [💬 Отзывы потока](scopeReviews.md)
- → Уведомляется событием: [Отзыв изменён](../../open-school/peer-review/events.md#round-mark/revised)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: mentor, first, unread, long

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока |
| `name` | string | нет | Имя автора; нет — не найдено |
| `relation` | "mentor" \| "student" \| "classmate" | да | Кем автор приходится адресату |
| `isFirst` | boolean | нет | Отзыв новый; нет — исправлен, прежний текст был |

### `linkLabels`

```json
{"openSchoolUi/peer-review/scopeReviews":"Читать отзывы"}
```
