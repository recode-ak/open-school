<!-- dmg-core docs gen — не править -->

# Остались сутки

Вид: Уведомление (`notification`) · id: `openSchoolUi/peer-review/reviewLastDay`

Тому, кто не нажал «Готово», за сутки до конца окна напоминают написать отзыв или отправить написанный.

## Получатели

из payload события, поля `personId`

## Связи

- → Ведёт на экран: [Окно отзывов](reviewCampaign.md)
- → Уведомляется событием: [Последний день круга отзывов](../../open-school/peer-review/events.md#round-mark/lastDay)
- → Читает UC: [Поток](../../open-school/stream/getStream.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: notWritten, notSent, noTitle, long

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока |
| `until` | string | да | Когда окно закроется — «2 января, 14:00», в зоне человека |
| `written` | boolean | да | Отзыв написан, но не отправлен |

### `linkLabels`

```json
{"openSchoolUi/peer-review/reviewCampaign":"✍️ К отзывам"}
```
