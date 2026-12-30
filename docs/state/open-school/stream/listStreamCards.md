<!-- dmg-core docs gen — не править -->

# Карточки потоков

Вид: UC (`useCase`) · id: `open-school/stream/listStreamCards`

Потоки с фильтрами по статусу, ментору и школе: название, модуль, ментор, статус, даты. Подробности потока — отдельным чтением.

Код: `platform/domain/src/stream/stream/uc/list-stream-cards.uc.ts`, `backend/stream/src/stream/uc/list-stream-cards.uc.ts`

## Связи

- → Работает с агрегатом: [Поток](stream.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Вызывает UC: [Отзывы о человеке](../peer-review/listPersonReviews.md)

## Свойства

- `type`: query
- `callers`: user, guest, system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `status` | "enrollment" \| "active" \| "completed" \| "archived" | нет | Только потоки в этом статусе |
| `mentorId` | string (uuid) | нет | Только потоки этого ментора |
| `schoolId` | string (uuid) | нет | Только потоки этой школы |

### `output`

Массив:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `title` | string | да | Заголовок потока |
| `moduleId` | string (uuid) | да | Идентификатор модуля потока |
| `mentorId` | string (uuid) | да | Идентификатор ментора потока |
| `schoolId` | string (uuid) | да | Идентификатор школы |
| `status` | "enrollment" \| "active" \| "completed" \| "archived" | да | Статус потока: набор, идёт, завершён, в архиве |
| `startDate` | integer | да | Время начала потока |
| `completedAt` | integer | нет | Время завершения потока |
