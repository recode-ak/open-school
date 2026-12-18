<!-- dmg-core docs gen — не править -->

# Закрыть задачи

Вид: UC (`useCase`) · id: `open-school/task/closeTasks`

Закрывает открытые задачи вида и ключа у всех исполнителей с указанным исходом; закрытые не трогает.

Код: `platform/domain/src/task/task/uc/close-tasks.uc.ts`, `backend/task/src/task/uc/close-tasks.uc.ts`

## Связи

- → Работает с агрегатом: [Задача](task.md)
- ← Вызывает UC: [Закрыть дела окна отзывов](../peer-review/index.md#closeReviewTasks), [Сверить задачи по окнам отзывов](../peer-review/index.md#syncReviewTasks), [Закрыть задачу «Завершить анкету»](../questionnaire/index.md#closeQuestionnaireTask), [Снять задачи по участнику без основания](../stream/index.md#cancelOutsiderTasks), [Закрыть дело «поток можно завершить»](../stream/index.md#closeCompletableTask), [Закрыть задачу по заявке в поток](../stream/index.md#closeEnrollmentRequestTask), [Закрыть дела простоя](../stream/index.md#closeIdleTasks), [Закрыть задачи по заявке в группу](../stream/index.md#closeJoinRequestTasks), [Закрыть дело «Пора поставить итог»](../stream/index.md#closeOutcomeDueTask), [Закрыть задачи по участнику без основания](../stream/index.md#closeOutsiderTasks), [Закрыть задачу по просьбе вернуться](../stream/index.md#closeReturnRequestTask), [Закрыть дело «пора запустить»](../stream/index.md#closeStartDueTask), [Сверить дело «пора запустить» по новому старту](../stream/index.md#syncStartDueTask)

## Свойства

- `type`: command
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `kind` | string | да | Вид задачи: модуль-владелец и имя дела |
| `key` | string | да | Ключ дела у владельца |
| `outcome` | "done" \| "declined" \| "expired" \| "cancelled" | да | Исход задачи |

### `output`

_Полей нет._
