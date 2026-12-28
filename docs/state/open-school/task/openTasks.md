<!-- dmg-core docs gen — не править -->

# Открыть задачи

Вид: UC (`useCase`) · id: `open-school/task/openTasks`

Открывает задачу вида и ключа каждому исполнителю: новая задача тому, у кого её нет, обновлённые идентификаторы — тому, у кого она уже открыта.

Код: `platform/domain/src/task/task-mark/uc/open-tasks.uc.ts`, `backend/task/src/task-mark/uc/open-tasks.uc.ts`

## Связи

- → Вызывает UC: [Открыть задачу приложения](../projects/openAppTask.md) (внешний модуль)
- → Отказывает ошибкой: [Полис закрыт](../polis/errors.md#polis/POLIS_CLOSED) (внешний модуль), [Полиса нет](../polis/errors.md#polis/POLIS_NOT_FOUND) (внешний модуль), [Проект закрыт](../projects/errors.md#project/PROJECT_CLOSED) (внешний модуль), [У проекта свой полис](../projects/errors.md#project/PROJECT_HAS_OWN_POLIS) (внешний модуль), [Проекта нет](../projects/errors.md#project/PROJECT_NOT_FOUND) (внешний модуль), [Цель стоит в другом полисе](../projects/errors.md#task/TASK_GOAL_ELSEWHERE) (внешний модуль)
- → Работает с агрегатом: [Отметка о задаче](task-mark.md)
- ← Вызывает UC: [Открыть задачи окна отзывов](../peer-review/index.md#openReviewTasks), [Открыть задачу «Завершить анкету»](../questionnaire/index.md#openQuestionnaireTask), [Сказать ментору о дне старта](../stream/index.md#noticeStreamStarts), [Открыть ментору задачу «поток можно завершить»](../stream/index.md#openCompletableTask), [Открыть задачу по заявке в поток](../stream/index.md#openEnrollmentRequestTask), [Открыть задачи по заявке в группу](../stream/index.md#openJoinRequestTasks), [Открыть ментору задачу «Пора поставить итог»](../stream/index.md#openOutcomeDueTask), [Открыть задачи по участнику без основания](../stream/index.md#openOutsiderTasks), [Открыть задачу по просьбе вернуться](../stream/index.md#openReturnRequestTask), [Открыть ментору задачу «не занимается»](../stream/index.md#openStudentIdleTask), [Открыть студенту задачу «Учёба стоит»](../stream/index.md#openStudyStalledTask), [Сверить задачу «пора запустить» по новому старту](../stream/index.md#syncStartDueTask)

## Свойства

- `type`: command
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `kind` | string | да | Вид задачи: модуль-владелец и имя задачи |
| `key` | string | да | Ключ задачи у владельца |
| `refs` | object | да | Идентификаторы владельца задачи |
| `executorIds` | string (uuid)[] | да | Исполнители задачи |
| `quiet` | boolean | нет | Тихо: без события «задача открыта» — задача о собственном действии исполнителя или о том, о чём ему в тот же миг сообщено другим сообщением |
| `expiresAt` | integer | нет | Время до когда задача ждёт: срок вышел — задача закрывается «истекло» |

### `output`

_Полей нет._
