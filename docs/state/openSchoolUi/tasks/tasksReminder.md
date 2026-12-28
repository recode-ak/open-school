<!-- dmg-core docs gen — не править -->

# 📋 Задачи ждут тебя

Вид: Уведомление (`notification`) · id: `openSchoolUi/tasks/tasksReminder`

Утренняя сводка исполнителю: строка на задачу, о которой пора напомнить, сколько она ждёт, сколько ещё открытых задач в «Моих задачах» и ссылка «📋 Мои задачи». Задача одна — одна строка и ссылка на эту задачу.

Код: `platform/ui/src/tasks/view-my-tasks/tasks-reminder.notification.ts`, `frontend/tasks/logic/src/view-my-tasks/tasks-reminder.ncode.ts`, `frontend/tasks/chat/src/view-my-tasks/tasks-reminder.view.ts`

## Получатели

из payload события, поля `executorId`

## Связи

- → Ставит место: [Вид задачи](index.md#taskKind) (at: cases)
- → Ведёт на экран: [📋 Мои задачи](myTasks.md)
- → Уведомляется событием: [Исполнителю пора напомнить о задачах](../../open-school/task/events.md#task/remindersDue)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: several, one, many, noSince, silent, oneSilent, long, markdown

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `rows` | object[] (поля — в Def, отпечаток 0ecc) | да | Строки сводки по порядку задач события (давние первыми); задачи без вклада или «задачи нет» — строки нет |
| `cases` | object[] (поля — в Def, отпечаток a6f6) | да | Показы вкладов владельцев — по строке на показ; у строки, о которой сервис не ответил, показа нет |
| `total` | integer | да | Сколько всего открытых задач у исполнителя, и не из сводки |

### `linkLabels`

```json
{"openSchoolUi/tasks/myTasks":"📋 Мои задачи"}
```
