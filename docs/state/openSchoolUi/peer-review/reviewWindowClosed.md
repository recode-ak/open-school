<!-- dmg-core docs gen — не править -->

# Окно отзывов закрылось

Вид: Уведомление (`notification`) · id: `openSchoolUi/peer-review/reviewWindowClosed`

Тому, кто до срока не написал и не пропустил отзыв, сообщают, что время вышло.

## Получатели

из payload события, поля `personId`

## Связи

- → Уведомляется событием: [Круг отзывов закрылся, а отзыва нет](../../open-school/peer-review/events.md#round-mark/missed)
- → Читает UC: [Поток](../../open-school/stream/getStream.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: titled, unread, long

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока |
