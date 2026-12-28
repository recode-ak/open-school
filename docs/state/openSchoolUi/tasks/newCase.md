<!-- dmg-core docs gen — не править -->

# 📋 Новая задача

Вид: Уведомление (`notification`) · id: `openSchoolUi/tasks/newCase`

Исполнителю — одно сообщение о задаче, открытой по событию: строка вида задачи и ссылка «▶️ К задаче» на эту задачу в «Моих задачах». Сверка и задача о собственном действии сообщения не дают.

Код: `platform/ui/src/tasks/view-my-tasks/new-case.notification.ts`, `frontend/tasks/logic/src/view-my-tasks/new-case.ncode.ts`, `frontend/tasks/chat/src/view-my-tasks/new-case.view.ts`

## Получатели

из payload события, поля `executorId`

## Связи

- → Ставит место: [Вид задачи](index.md#taskKind) (at: case)
- → Ведёт на экран: [📋 Мои задачи](myTasks.md)
- → Уведомляется событием: [Задача открыта исполнителю](../../open-school/task/events.md#task/opened)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: notice, titleOnly, noCase, silent, long, markdown

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `line` | string | нет | Что за задача: notice вклада, без него — title; вклада или задачи нет — поля нет |
| `case` | object (поля — в Def, отпечаток adca) | нет | Показ вклада владельца задачи; вклада или задачи нет — поля нет |
| `silent` | true | нет | Сервис не ответил, что это за задача — неизвестно; ответил — нет |

### `linkLabels`

```json
{"openSchoolUi/tasks/myTasks":"▶️ К задаче"}
```
