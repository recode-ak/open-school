<!-- dmg-core docs gen — не править -->

# Сверить задачи вида

Вид: UC (`useCase`) · id: `open-school/task/syncTasks`

Приводит открытые задачи вида к тому, что сейчас ждёт у владельца: открывает недостающие исполнителям задачи, закрывает лишние и задачи исполнителей, которых больше нет у их повода, с исходом «отменена»; повтор ничего не меняет.

Код: `platform/domain/src/task/task-mark/uc/sync-tasks.uc.ts`, `backend/task/src/task-mark/uc/sync-tasks.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль), [Открытые задачи приложения](../projects/listAppTasks.md) (внешний модуль), [Сверить задачи приложения](../projects/syncAppTasks.md) (внешний модуль)
- → Работает с агрегатом: [Отметка о задаче](task-mark.md)
- ← Вызывает UC: [Сверить задачи по окнам отзывов](../peer-review/index.md#syncReviewTasks), [Сверить задачи «Завершить анкету»](../questionnaire/index.md#syncQuestionnaireTasks), [Сверить задачи организаторов](../stream/index.md#syncOrganizerTasks), [Сверить задачи по потокам](../stream/index.md#syncStreamTasks), [Сверить задачи по записям студентов](../stream/index.md#syncStudentTasks)

## Свойства

- `type`: command
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `kind` | string | да | Вид задачи: модуль-владелец и имя задачи |
| `items` | object[] (поля — в Def, отпечаток c7b8) | да | Все поводы вида, которые сейчас ждут |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `opened` | integer | да | Сколько задач открыто |
| `closed` | integer | да | Сколько задач закрыто |
