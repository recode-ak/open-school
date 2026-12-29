<!-- dmg-core docs gen — не править -->

# Записаться на поток

Вид: UC (`useCase`) · id: `open-school/stream/enrollStudent` · открыт человеку

Зачисляет вызывающего на поток в наборе или подаёт заявку в идущий: проверяет, что он не выбывал из идущего потока, не проходил поток, не ждёт решения по заявке и не учится в этом потоке, блокировку после неверных слов, допуск к модулю и наличие шагов; кодовое слово сверяет последним. Ушедший из потока в наборе записывается снова той же записью.

Код: `platform/domain/src/stream/student/uc/enroll-student.uc.ts`, `backend/stream/src/student/uc/enroll-student.uc.ts`

## Связи

- → Вызывает UC: [Условие допуска к модулю](../course/getModulePrerequisite.md), [Добавить участника](../polis/addParticipant.md) (внешний модуль), [Прекратить участие](../polis/endParticipation.md) (внешний модуль), [Войти из родителя](../polis/enterPolis.md) (внешний модуль), [Полис](../polis/getPolis.md) (внешний модуль), [Вступить в участники](../polis/joinPolis.md) (внешний модуль), [Уйти из участников](../polis/leaveParticipation.md) (внешний модуль), [Назвать итог](../polis/setOutcome.md) (внешний модуль), [Завести цель внутри цели](../projects/addGoal.md) (внешний модуль), [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль), [Закрыть проект выполненным](../projects/completeProject.md) (внешний модуль), [Завести проект](../projects/createProject.md) (внешний модуль), [Открыть задачу приложения](../projects/openAppTask.md) (внешний модуль), [Начать вложенную цель](../projects/startGoal.md) (внешний модуль), [Остановить проект](../projects/stopProject.md) (внешний модуль), [Люди по списку uuid](../user/getUsersByIds.md) (внешний модуль)
- → Проверяет правило: [Попытки не исчерпаны](student.md#attemptsAvailable), [Прежнее действие доведено](student.md#noBegun), [Нет ждущей заявки в поток](student.md#noPendingRequest), [Не проходил этот поток](student.md#notFinishedThisStream), [Не выбывал из идущего потока](student.md#notLeftThisStream), [Не ментор потока](student.md#notStreamMentor), [Не учится в этом потоке](student.md#notStudyingThisStream), [Предыдущий модуль пройден](student.md#prerequisitePassed), [В потоке есть шаги](student.md#streamHasSteps), [Поток открыт](student.md#streamOpen)
- → Публикует: [Студент зачислен](events.md#student/enrolled), [Подана заявка в идущий поток](events.md#student/requested)
- → Отказывает ошибкой: [Уже член полиса](../polis/errors.md#polis/POLIS_ALREADY_MEMBER) (внешний модуль), [Уже участник](../polis/errors.md#polis/POLIS_ALREADY_PARTICIPANT) (внешний модуль), [Полис закрыт](../polis/errors.md#polis/POLIS_CLOSED) (внешний модуль), [Набор закрыт](../polis/errors.md#polis/POLIS_ENROLLMENT_CLOSED) (внешний модуль), [Не участник](../polis/errors.md#polis/POLIS_NOT_PARTICIPANT) (внешний модуль), [День раньше, чем можно](../polis/errors.md#polis/POLIS_PERIOD_DAY_EARLY) (внешний модуль), [Периода нет](../polis/errors.md#polis/POLIS_PERIOD_NOT_FOUND) (внешний модуль), [Человек не найден](../polis/errors.md#polis/POLIS_PERSON_UNKNOWN) (внешний модуль), [Поток не найден](errors.md#stream/STREAM_NOT_FOUND), [Поток ещё сохраняется — попробуй через минуту](errors.md#stream/STREAM_POLIS_PENDING), [Набор на поток закрыт.](errors.md#student/STUDENT_ENROLLMENT_CLOSED), [Ты уже прошёл этот поток — записаться в него снова нельзя](errors.md#student/STUDENT_FINISHED_THIS_STREAM), [Ты уже учился в этом потоке — попросись обратно на карточке потока, решит ментор](errors.md#student/STUDENT_LEFT_THIS_STREAM), [Ты ведёшь этот поток — записаться в него студентом нельзя](errors.md#student/STUDENT_MENTOR_CANNOT_ENROLL), [В потоке нет доступных шагов](errors.md#student/STUDENT_NO_STEPS), [Прошлое действие ещё записывается — попробуй через минуту](errors.md#student/STUDENT_POLIS_PENDING), [Ответ задерживается. Мы доделаем сами, а не выйдет — напишем. Нажимать ещё раз не нужно](errors.md#student/STUDENT_POLIS_SILENT), [Сначала пройди предыдущий модуль курса](errors.md#student/STUDENT_PREREQUISITE_NOT_PASSED), [Заявка уже подана — ментор ещё не решил](errors.md#student/STUDENT_REQUEST_PENDING), [Ты уже учишься в этом потоке](errors.md#student/STUDENT_STUDYING_THIS_STREAM), [Слишком много неверных слов](errors.md#student/STUDENT_TOO_MANY_ATTEMPTS)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [🔑 Ввести слово](../../openSchoolUi/streams/streamEnroll.md#enterKey), [📝 Записаться](../../openSchoolUi/streams/streamEnroll.md#join)
- ← Выполняет: [Набирает студентов](../mentor-stream/index.md#recruit), [Записывается в поток](../student-path/index.md#join)

## Свойства

- `type`: command
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |  |
| `enrollmentKey` | string | нет | Кодовое слово потока, если оно задано | чувствительное |

### `output`

Вариант 1:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `outcome` | "enrolled" | да | Исход: записан |
| `studentId` | string (uuid) | да | Идентификатор записи студента |

Вариант 2:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `outcome` | "requested" | да | Исход: поток идёт — подана заявка ментору |
| `studentId` | string (uuid) | да | Идентификатор записи-заявки |

Вариант 3:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `outcome` | "wrong_key" | да | Исход: неверное кодовое слово, попытка учтена |
| `attemptsLeft` | integer | да | оставшихся попыток |
| `lockedUntil` | integer | нет | Время окончания блокировки записи |
