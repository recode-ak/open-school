<!-- dmg-core docs gen — не править -->

# Окно отзывов закрылось

Вид: Уведомление (`notification`) · id: `openSchoolUi/peer-review/reviewWindowClosed`

Тому, кто не нажал «Готово» до срока, сообщают, что окно закрылось: отзыв не написан или остался неотправленным.

## Получатели

из payload события, поля `personId`

## Связи

- → Уведомляется событием: [Круг отзывов закрылся без «Готово»](../../open-school/peer-review/events.md#round-mark/missed)
- → Читает UC: [Мой ответ в круге](../../open-school/questionnaires/getMyAnswer.md) (внешний модуль), [Поток](../../open-school/stream/getStream.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: notWritten, notSent, unread, long

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока |
| `closedOn` | string | да | Когда окно закрылось — «2 января, 14:00», в зоне человека |
| `written` | boolean | нет | Был ли отзыв написан; polis не ответил — поля нет |
