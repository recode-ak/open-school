<!-- dmg-core docs gen — не править -->

# Остался один день

Вид: Уведомление (`notification`) · id: `openSchoolUi/peer-review/reviewLastDay`

Тому, кто ещё не написал и не пропустил отзыв, за сутки до конца окна напоминают о нём.

## Получатели

из payload события, поля `personId`

## Связи

- → Ведёт на экран: [Окно отзывов](reviewCampaign.md)
- → Уведомляется событием: [Последний день круга отзывов](../../open-school/peer-review/events.md#round-mark/lastDay)
- → Читает UC: [Поток](../../open-school/stream/getStream.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: titled, noTitle, long

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока |
| `until` | string | да | Когда окно закроется — «2 января, 14:00», в зоне человека |

### `linkLabels`

```json
{"openSchoolUi/peer-review/reviewCampaign":"✍️ К отзывам"}
```
