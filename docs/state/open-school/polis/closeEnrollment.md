<!-- dmg-core docs gen — не править -->

# Закрыть набор

Вид: UC (`useCase`) · id: `open-school/polis/closeEnrollment` · открыт человеку · внешний модуль

Сами больше не вступают, добавляет организатор или приложение-хозяин; нынешние участники остаются. Видно всем и остаётся в истории.

## Связи

- → Проверяет правило: [Меняет приложение-хозяин](polis.md#sentByOwner) (внешний модуль)
- → Публикует: [Набор закрыт](events.md#polis/enrollmentClosed) (внешний модуль)
- → Отказывает ошибкой: [Полис закрыт](errors.md#polis/POLIS_CLOSED) (внешний модуль), [Набор закрыт](errors.md#polis/POLIS_ENROLLMENT_CLOSED) (внешний модуль), [Полиса нет](errors.md#polis/POLIS_NOT_FOUND) (внешний модуль), [Полис ведёт другое приложение](errors.md#polis/POLIS_OWNER_APP_OTHER) (внешний модуль)
- → Работает с агрегатом: [Полис](polis.md) (внешний модуль)
- ← Вызывает UC: [Запустить поток](../stream/activateStream.md), [Доделать действия, на которые polis не ответил](../stream/index.md#finishPolisSteps)

## Свойства

- `type`: command
- `callers`: user, system
- `policy`: `canOrganize` — Организатор полиса; отказ: «Это может только организатор этого полиса.»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `polisId` | string (uuid) | да | Идентификатор сущности |

Незнакомые поля — отказ.

### `output`

_Полей нет._
