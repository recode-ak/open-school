<!-- dmg-core docs gen — не править -->

# Мои задачи

Вид: UC (`useCase`) · id: `open-school/task/listMyTasks` · открыт человеку

Одна открытая задача вызывающего на страницу, давние первыми: число задач, фактическая страница (за краем — последняя) и задача страницы.

Код: `platform/domain/src/task/task/uc/list-my-tasks.uc.ts`, `backend/task/src/task/uc/list-my-tasks.uc.ts`

## Связи

- → Работает с агрегатом: [Задача](task.md)
- ← Читает UC: [Главное меню](../../openSchoolUi/home/homeMenu.md), [📋 Мои задачи](../../openSchoolUi/tasks/myTasks.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `page` | integer | нет | Номер страницы с нуля |
| `task` | object (поля — в Def) | нет | Дело, на котором открыть список |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `total` | integer | да | Число открытых задач |
| `page` | integer | да | Фактическая страница: за краем — последняя, пусто — 0 |
| `task` | object (поля — в Def) | нет | Задача страницы; задач нет — поля нет |
