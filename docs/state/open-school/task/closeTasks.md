<!-- dmg-core docs gen — не править -->

# Закрыть задачи

Вид: UC (`useCase`) · id: `open-school/task/closeTasks`

Закрывает открытые задачи вида и ключа у всех исполнителей с указанным исходом; закрытые не трогает.

Код: `platform/domain/src/task/task-mark/uc/close-tasks.uc.ts`, `backend/task/src/task-mark/uc/close-tasks.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль)
- → Работает с агрегатом: [Отметка о задаче](task-mark.md)
- ← Вызывает UC: [Закрыть задачи окна отзывов](../peer-review/index.md#closeReviewTasks), [Закрыть задачу «Завершить анкету»](../questionnaire/index.md#closeQuestionnaireTask), [Снять задачи по участнику без основания](../stream/index.md#cancelOutsiderTasks), [Закрыть задачу «поток можно завершить»](../stream/index.md#closeCompletableTask), [Закрыть задачу по заявке в поток](../stream/index.md#closeEnrollmentRequestTask), [Закрыть задачи простоя](../stream/index.md#closeIdleTasks), [Закрыть задачи по заявке в группу](../stream/index.md#closeJoinRequestTasks), [Закрыть задачу «Пора поставить итог»](../stream/index.md#closeOutcomeDueTask), [Закрыть задачи по участнику без основания](../stream/index.md#closeOutsiderTasks), [Закрыть задачу по просьбе вернуться](../stream/index.md#closeReturnRequestTask), [Закрыть задачу «пора запустить»](../stream/index.md#closeStartDueTask), [Сверить задачу «пора запустить» по новому старту](../stream/index.md#syncStartDueTask)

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
