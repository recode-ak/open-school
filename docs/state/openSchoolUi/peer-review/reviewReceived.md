<!-- dmg-core docs gen — не править -->

# Новый отзыв

Вид: Уведомление (`notification`) · id: `openSchoolUi/peer-review/reviewReceived`

Адресату сообщают, что окно закрылось и о нём написали: поток, авторы и кем они ему приходятся.

## Получатели

из payload события, поля `recipientId`

## Связи

- → Ведёт на экран: [💬 Отзывы потока](scopeReviews.md)
- → Уведомляется событием: [О человеке сказали в круге отзывов](../../open-school/peer-review/events.md#round-mark/told)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: several, one, unread, long

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока |
| `authors` | object[] (поля — в Def, отпечаток 2144) | да | Кто написал |

### `linkLabels`

```json
{"openSchoolUi/peer-review/scopeReviews":"Читать отзывы"}
```
