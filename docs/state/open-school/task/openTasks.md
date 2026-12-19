<!-- dmg-core docs gen — не править -->

# Открыть задачи

Вид: UC (`useCase`) · id: `open-school/task/openTasks`

Открывает дело вида и ключа каждому исполнителю: новая задача тому, у кого её нет, обновлённые идентификаторы — тому, у кого она уже открыта.

Код: `platform/domain/src/task/task/uc/open-tasks.uc.ts`, `backend/task/src/task/uc/open-tasks.uc.ts`

## Связи

- → Публикует: [Дело открыто исполнителю](events.md#task/opened)
- → Работает с агрегатом: [Задача](task.md)
- ← Вызывает UC: [Открыть дела окна отзывов](../peer-review/index.md#openReviewTasks), [Открыть задачу «Завершить анкету»](../questionnaire/index.md#openQuestionnaireTask), [Сказать ментору о дне старта](../stream/index.md#noticeStreamStarts), [Открыть ментору дело «поток можно завершить»](../stream/index.md#openCompletableTask), [Открыть задачу по заявке в поток](../stream/index.md#openEnrollmentRequestTask), [Открыть задачи по заявке в группу](../stream/index.md#openJoinRequestTasks), [Открыть ментору дело «Пора поставить итог»](../stream/index.md#openOutcomeDueTask), [Открыть задачи по участнику без основания](../stream/index.md#openOutsiderTasks), [Открыть задачу по просьбе вернуться](../stream/index.md#openReturnRequestTask), [Открыть ментору дело «не занимается»](../stream/index.md#openStudentIdleTask), [Открыть студенту дело «Учёба стоит»](../stream/index.md#openStudyStalledTask), [Сверить дело «пора запустить» по новому старту](../stream/index.md#syncStartDueTask)

## Свойства

- `type`: command
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `kind` | string | да | Вид задачи: модуль-владелец и имя дела |
| `key` | string | да | Ключ дела у владельца |
| `refs` | object | да | Идентификаторы владельца дела |
| `executorIds` | string (uuid)[] | да | Исполнители дела |
| `quiet` | boolean | нет | Тихо: без события «дело открыто» — дело о собственном действии исполнителя или о том, о чём ему в тот же миг сообщено другим сообщением |
| `expiresAt` | integer | нет | Время до когда дело ждёт: срок вышел — дело закрывается «истекло» |

### `output`

_Полей нет._
