<!-- dmg-core docs gen — не править -->

# Переместить задачу

Вид: UC (`useCase`) · id: `open-school/projects/moveTask` · открыт человеку · внешний модуль

Перемещает открытую задачу в открытую цель того же полиса или в его «Текущие»; в сданную вложенную — нет, её сначала возвращают. Перемещает автор, пока он член полиса, или любой организатор. Id, люди и срок прежние, причины не нужно: откуда и куда — в истории. Она уже там — TASK_NOTHING_CHANGED. В другой полис задачу не перемещают.

## Связи

- → Проверяет правило: [Меняет приложение-хозяин](../polis/polis.md#sentByPolisOwner) (внешний модуль), [Делает человек, а не агент](project.md#byPerson) (внешний модуль), [Названа цель, а не проект](project.md#goalNotProject) (внешний модуль), [Цель не ждёт приёмки](project.md#goalNotSubmitted) (внешний модуль), [Цель открыта](project.md#goalOpen) (внешний модуль), [Цель стоит в полисе задачи](task.md#goalIsHere) (внешний модуль)
- → Публикует: [Задача перемещена](events.md#task/moved) (внешний модуль)
- → Отказывает ошибкой: [Полиса нет](../polis/errors.md#polis/POLIS_NOT_FOUND) (внешний модуль), [Полис ведёт другое приложение](../polis/errors.md#polis/POLIS_OWNER_APP_OTHER) (внешний модуль), [Это делает человек](errors.md#project/PROJECT_BY_PERSON_ONLY) (внешний модуль), [Проект закрыт](errors.md#project/PROJECT_CLOSED) (внешний модуль), [Вложенная цель не в том состоянии](errors.md#project/PROJECT_GOAL_WRONG_STATE) (внешний модуль), [У проекта свой полис](errors.md#project/PROJECT_HAS_OWN_POLIS) (внешний модуль), [Проекта нет](errors.md#project/PROJECT_NOT_FOUND) (внешний модуль), [Задача закрыта](errors.md#task/TASK_CLOSED) (внешний модуль), [Цель стоит в другом полисе](errors.md#task/TASK_GOAL_ELSEWHERE) (внешний модуль), [Ничего не изменилось](errors.md#task/TASK_NOTHING_CHANGED) (внешний модуль), [Задачи нет](errors.md#task/TASK_NOT_FOUND) (внешний модуль), [Задача приложения](errors.md#task/TASK_OF_APP) (внешний модуль)
- → Работает с агрегатом: [Задача](task.md) (внешний модуль)

## Свойства

- `type`: command
- `callers`: user, system
- `policy`: `canMove` — Автор или организатор полиса: `isAuthor` — Автор, пока он член полиса или `isOrganizer` — Организатор полиса; отказ: «Переместить задачу может только тот, кто её поставил, пока он член полиса, или организатор полиса. Кто автор, скажет getTask, кто организатор — getPolis.»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `taskId` | string (uuid) | да | Идентификатор сущности |
| `goalId` | string (uuid) \| null | да | Куда: цель того же полиса; null — в «Текущие» |

Незнакомые поля — отказ.

### `output`

_Полей нет._
