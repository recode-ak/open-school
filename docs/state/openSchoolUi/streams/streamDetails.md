<!-- dmg-core docs gen — не править -->

# 📋 Детали потока

Вид: Экран (`screen`) · id: `openSchoolUi/streams/streamDetails`

Расширенная информация потока: цель, результат, правила, аудитория и дополнения; заполненные поля.

Код: `platform/ui/src/streams/view-stream/stream-details.screen.ts`, `frontend/streams/logic/src/view-stream/stream-details.scode.ts`, `frontend/streams/chat/src/view-stream/stream-details.view.ts`

## Связи

- → Читает UC: [Поток](../../open-school/stream/getStream.md)
- ← Включает: [Поток](viewStream.md)
- ← Ведёт на экран: [📋 Детали](streamCard.md#details)

## Свойства

- `hint`: Цель, результат и правила потока словами
- `examples`: filled, empty

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `title` | string | да | Название потока |
| `goal` | string | нет | Цель обучения; пусто — строки нет |
| `result` | string | нет | Результат обучения; пусто — строки нет |
| `rules` | string | нет | Правила прохождения; пусто — строки нет |
| `targetAudience` | string | нет | Целевая аудитория; пусто — строки нет |
| `additional` | string | нет | Дополнительные сведения; пусто — строки нет |
