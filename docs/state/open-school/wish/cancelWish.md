<!-- dmg-core docs gen — не править -->

# Отменить желание

Вид: UC (`useCase`) · id: `open-school/wish/cancelWish` · открыт человеку

Отменяет текущее желание пользователя на курс или модуль: выраженное или подтверждённое.

Код: `platform/domain/src/wish/wish/uc/cancel-wish.uc.ts`, `backend/wish/src/wish/uc/cancel-wish.uc.ts`

## Связи

- → Проверяет правило: [Желание можно отменить](wish.md#cancellable)
- → Отказывает ошибкой: [Отменить можно только выраженное или подтверждённое желание](errors.md#wish/WISH_NOT_CANCELLABLE), [Желание не найдено](errors.md#wish/WISH_NOT_FOUND)
- → Работает с агрегатом: [Желание](wish.md)
- ← Вызывает UC: [🗑️ Отменить желание](../../openSchoolUi/courses/courseWish.md#cancel), [🗑️ Отменить желание](../../openSchoolUi/courses/moduleWish.md#cancel)
- ← Выполняет: [Ждёт набора](../student-path/index.md#open)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `isAuthor` — Автор желания; отказ: «Отменить желание может только его автор.»

### `input`

Вариант 1:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `kind` | "course" | да | Цель — курс |
| `courseId` | string (uuid) | да | Идентификатор курса |
| `expectedVersion` | integer | нет | Версия желания, которую видел клиент |

Вариант 2:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `kind` | "module" | да | Цель — модуль |
| `moduleId` | string (uuid) | да | Идентификатор модуля |
| `expectedVersion` | integer | нет | Версия желания, которую видел клиент |

### `output`

_Полей нет._
