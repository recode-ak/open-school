<!-- dmg-core docs gen — не править -->

# Открыть набор

Вид: UC (`useCase`) · id: `open-school/polis/openEnrollment` · открыт человеку · внешний модуль

Пока набор открыт, любой человек вступает в участники сам. У нового полиса набор закрыт. Видно всем и остаётся в истории.

## Связи

- → Проверяет правило: [Меняет приложение-хозяин](polis.md#sentByOwner) (внешний модуль)
- → Публикует: [Набор открыт](events.md#polis/enrollmentOpened) (внешний модуль)
- → Отказывает ошибкой: [Полис закрыт](errors.md#polis/POLIS_CLOSED) (внешний модуль), [Набор уже открыт](errors.md#polis/POLIS_ENROLLMENT_OPEN) (внешний модуль), [Полиса нет](errors.md#polis/POLIS_NOT_FOUND) (внешний модуль), [Полис ведёт другое приложение](errors.md#polis/POLIS_OWNER_APP_OTHER) (внешний модуль)
- → Работает с агрегатом: [Полис](polis.md) (внешний модуль)
- ← Вызывает UC: [Создать поток](../stream/createStream.md), [Доделать действия, на которые polis не ответил](../stream/index.md#finishPolisSteps)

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
