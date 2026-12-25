<!-- dmg-core docs gen — не править -->

# 📋 Новое дело

Вид: Уведомление (`notification`) · id: `openSchoolUi/tasks/newCase`

Исполнителю — одно сообщение о деле, открытом по событию: строка вида дела и ссылка «▶️ К задаче» на это дело в «Моих задачах». Сверка и дело о собственном действии сообщения не дают.

Код: `platform/ui/src/tasks/view-my-tasks/new-case.notification.ts`, `frontend/tasks/logic/src/view-my-tasks/new-case.ncode.ts`, `frontend/tasks/chat/src/view-my-tasks/new-case.view.ts`

## Получатели

из payload события, поля `executorId`

## Связи

- → Ставит место: [Вид дела](index.md#taskKind) (at: case)
- → Ведёт на экран: [📋 Мои задачи](myTasks.md)
- → Уведомляется событием: [Дело открыто исполнителю](../../open-school/task/events.md#task/opened)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: notice, titleOnly, noCase, long, markdown

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `line` | string | нет | Что за дело: notice вклада, без него — title; вклада или дела нет — поля нет |
| `case` | object (поля — в Def, отпечаток 296a) | нет | Показ вклада владельца дела; вклада или дела нет — поля нет |

### `linkLabels`

```json
{"openSchoolUi/tasks/myTasks":"▶️ К задаче"}
```
