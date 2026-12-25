<!-- dmg-core docs gen — не править -->

# 📋 Дела ждут тебя

Вид: Уведомление (`notification`) · id: `openSchoolUi/tasks/tasksReminder`

Утренняя сводка исполнителю: строка на дело, о котором пора напомнить, сколько оно ждёт, сколько ещё открытых дел в «Моих задачах» и ссылка «📋 Мои задачи». Дело одно — одна строка и ссылка на это дело.

Код: `platform/ui/src/tasks/view-my-tasks/tasks-reminder.notification.ts`, `frontend/tasks/logic/src/view-my-tasks/tasks-reminder.ncode.ts`, `frontend/tasks/chat/src/view-my-tasks/tasks-reminder.view.ts`

## Получатели

из payload события, поля `executorId`

## Связи

- → Ставит место: [Вид дела](index.md#taskKind) (at: cases)
- → Ведёт на экран: [📋 Мои задачи](myTasks.md)
- → Уведомляется событием: [Исполнителю пора напомнить о делах](../../open-school/task/events.md#task/remindersDue)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: several, one, many, noSince, long, markdown

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `rows` | object[] (поля — в Def, отпечаток 0849) | да | Строки сводки по порядку дел события (давние первыми); дела без вклада или «дела нет» — строки нет |
| `cases` | object[] (поля — в Def, отпечаток eb6d) | да | Показы вкладов владельцев — по строке на показ |
| `total` | integer | да | Сколько всего открытых дел у исполнителя, и не из сводки |

### `linkLabels`

```json
{"openSchoolUi/tasks/myTasks":"📋 Мои задачи"}
```
