<!-- dmg-core docs gen — не править -->

# Отметка о задаче

Вид: Агрегат (`aggregate`) · id: `open-school/task/task-mark`

Что школа уже сказала человеку о его задаче в polis: сообщили о новой, напомнили, сказали, что срок вышел. Одна запись на задачу и человека; сама задача — в polis.

Код: `platform/domain/src/task/task-mark/task-mark.ar.ts`

## Связи

- ← Работает с агрегатом: [Закрыть задачи](closeTasks.md), [На мне](listMyTasks.md), [Открыть задачи](openTasks.md), [Утренняя сводка задач](index.md#remindTasks), [Сверить задачи вида](syncTasks.md), [Сказать, что срок задачи вышел](index.md#tellExpiredTask), [Сказать о новой задаче](index.md#tellNewTask)

## Состав

| Вид | Узлов |
|---|---|
| [Событие](events.md) | 4 |

## Свойства

### `state`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `createdAt` | integer | да | Время создания |
| `updatedAt` | integer | да | Время изменения |
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |
| `taskId` | string (uuid) | да | Идентификатор задачи в polis |
| `personId` | string (uuid) | да | Идентификатор человека |
| `kind` | string | да | Вид задачи: модуль-владелец и имя задачи |
| `key` | string | да | Ключ задачи у владельца |
| `toldAt` | integer | нет | Время когда сказали о новой задаче |
| `remindedAt` | integer | нет | Время когда последний раз напомнили |
| `expiredAt` | integer | нет | Время когда сказали, что срок вышел |
