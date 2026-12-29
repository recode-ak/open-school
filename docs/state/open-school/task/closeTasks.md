<!-- dmg-core docs gen — не править -->

# Закрыть задачи

Вид: UC (`useCase`) · id: `open-school/task/closeTasks`

Закрывает открытые задачи вида и ключа у всех исполнителей с указанным исходом; закрытые не трогает.

Код: `platform/domain/src/task/task-mark/uc/close-tasks.uc.ts`, `backend/task/src/task-mark/uc/close-tasks.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль)
- → Работает с агрегатом: [Отметка о задаче](task-mark.md)

## Свойства

- `type`: command
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `kind` | string | да | Вид задачи: модуль-владелец и имя задачи |
| `key` | string | да | Ключ задачи у владельца |
| `outcome` | "done" \| "declined" \| "expired" \| "cancelled" | да | Исход задачи |

### `output`

_Полей нет._
