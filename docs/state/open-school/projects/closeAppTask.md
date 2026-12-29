<!-- dmg-core docs gen — не править -->

# Закрыть задачу приложения

Вид: UC (`useCase`) · id: `open-school/projects/closeAppTask` · открыт человеку · внешний модуль

Приложение закрывает свою открытую задачу по kind и key и говорит, чем она кончилась. Имя приложения берётся из подписи: чужую задачу с теми же kind и key это не заденет. Полис мог закрыться или перейти к другому приложению — открывшее закрывает всё равно. Такой открытой нет — closed: false, и это не ошибка: её закрыли раньше, и повтор безопасен. Закрытая не открывается.

## Связи

- → Публикует: [Приложение закрыло задачу](events.md#task/appClosed) (внешний модуль), [Задача закрыта](events.md#task/settled) (внешний модуль)
- → Работает с агрегатом: [Задача](task.md) (внешний модуль)
- ← Вызывает UC: [Закрыть окно отзывов об уходе вернувшегося](../peer-review/index.md#closeLeftCampaign), [Написать отзыв](../peer-review/createReview.md), [Сверить задачи по окнам отзывов](../peer-review/index.md#syncReviewTasks), [Прервать анкету](../questionnaire/abandon.md), [Ответить на вопрос анкеты](../questionnaire/answer.md), [Оставить прежний ответ](../questionnaire/keepAnswer.md), [Пропустить уточнение к ответу](../questionnaire/skipClarification.md), [Сверить задачи «Завершить анкету»](../questionnaire/index.md#syncQuestionnaireTasks), [Принять вступление в группу студентов](../stream/acceptGroupJoin.md), [Принять выход из группы студентов](../stream/acceptOutsiderLeave.md), [Запустить поток](../stream/activateStream.md), [Принять заявку в поток](../stream/approveEnrollmentRequest.md), [Одобрить заявку на вход в группу](../stream/approveJoinRequest.md), [Завершить шаг](../stream/completeStep.md), [Завершить поток](../stream/completeStream.md), [Указать исход студента](../stream/completeStudent.md), [Продолжить занятие](../stream/continueSession.md), [Отклонить заявку в поток](../stream/declineEnrollmentRequest.md), [Отклонить заявку на вход в группу](../stream/declineJoinRequest.md), [Отклонить просьбу вернуться](../stream/declineReturnRequest.md), [Выйти из потока](../stream/dropStudent.md), [Изменить поток](../stream/editStream.md), [Записаться на поток](../stream/enrollStudent.md), [Исключить постороннего из группы](../stream/excludeOutsider.md), [Доделать действия, на которые polis не ответил](../stream/index.md#finishPolisSteps), [Мониторинг бездействующих студентов](../stream/index.md#inactivitySweep), [Оставить участника без основания](../stream/keepOutsider.md), [Напомнить ментору позже](../stream/keepStudent.md), [Вернуть студента в поток](../stream/reinstateStudent.md), [Заявка на вход в группу студентов](../stream/requestGroupJoin.md), [Попроситься обратно в поток](../stream/requestReturn.md), [Вернуть занятие](../stream/returnSession.md), [Начать занятие](../stream/startSession.md), [Сверить задачи организаторов](../stream/index.md#syncOrganizerTasks), [Сверить задачи по потокам](../stream/index.md#syncStreamTasks), [Сверить задачи по записям студентов](../stream/index.md#syncStudentTasks), [Взять паузу в учёбе](../stream/takePause.md), [Закрыть задачи](../task/closeTasks.md)

## Свойства

- `type`: command
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `kind` | string | да | Вид задачи; какие бывают, решает приложение |
| `key` | string | да | Ключ задачи: среди открытых этого вида он один |
| `outcome` | "done" \| "declined" \| "expired" \| "cancelled" | да | Чем кончилась: сделана, отказали, истекла, больше не нужна |

Незнакомые поля — отказ.

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `closed` | boolean | да | Закрыта сейчас; false — такой открытой не было |
