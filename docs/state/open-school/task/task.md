<!-- dmg-core docs gen — не править -->

# Задача

Вид: Агрегат (`aggregate`) · id: `open-school/task/task`

Задача, которая ждёт исполнителя: открывается и закрывается командами модуля-владельца, исполнитель видит свои открытые.

Код: `platform/domain/src/task/task/task.ar.ts`

## Связи

- ← Работает с агрегатом: [Закрыть задачи](closeTasks.md), [Мои задачи](listMyTasks.md), [Открыть задачи](openTasks.md), [Утренняя сводка задач](index.md#remindTasks), [Сверить задачи вида](syncTasks.md)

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
| `kind` | string | да | Вид задачи: модуль-владелец и имя задачи |
| `key` | string | да | Ключ задачи у владельца |
| `refs` | object | да | Идентификаторы владельца задачи |
| `executorId` | string (uuid) | да | Идентификатор исполнителя |
| `status` | "open" \| "closed" | да | Статус задачи |
| `outcome` | "done" \| "declined" \| "expired" \| "cancelled" | нет | Исход задачи |
| `closedAt` | integer | нет | Время закрытия |
| `expiresAt` | integer | нет | Время до когда задача ждёт |
| `remindedAt` | integer | нет | Время когда последний раз напомнили исполнителю |

### `statuses`

```json
{"open":{"label":"Открыта"},"closed":{"label":"Закрыта"}}
```

### `transitions`

```json
{"close":{"from":["open"],"to":"closed","idempotent":true,"rejects":{}}}
```
