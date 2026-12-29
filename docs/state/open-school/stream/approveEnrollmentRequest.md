<!-- dmg-core docs gen — не править -->

# Принять заявку в поток

Вид: UC (`useCase`) · id: `open-school/stream/approveEnrollmentRequest` · открыт человеку

Принимает заявку в идущий поток: человек начинает учиться с первого шага программы потока; нельзя, если поток уже завершён.

Код: `platform/domain/src/stream/student/uc/approve-enrollment-request.uc.ts`, `backend/stream/src/student/uc/approve-enrollment-request.uc.ts`

## Связи

- → Вызывает UC: [Добавить участника](../polis/addParticipant.md) (внешний модуль), [Прекратить участие](../polis/endParticipation.md) (внешний модуль), [Войти из родителя](../polis/enterPolis.md) (внешний модуль), [Полис](../polis/getPolis.md) (внешний модуль), [Вступить в участники](../polis/joinPolis.md) (внешний модуль), [Уйти из участников](../polis/leaveParticipation.md) (внешний модуль), [Назвать итог](../polis/setOutcome.md) (внешний модуль), [Завести цель внутри цели](../projects/addGoal.md) (внешний модуль), [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль), [Закрыть проект выполненным](../projects/completeProject.md) (внешний модуль), [Завести проект](../projects/createProject.md) (внешний модуль), [Открыть задачу приложения](../projects/openAppTask.md) (внешний модуль), [Начать вложенную цель](../projects/startGoal.md) (внешний модуль), [Остановить проект](../projects/stopProject.md) (внешний модуль), [Люди по списку uuid](../user/getUsersByIds.md) (внешний модуль)
- → Проверяет правило: [Прежнее действие доведено](student.md#noBegun), [В потоке есть шаги](student.md#streamHasSteps), [Поток открыт](student.md#streamOpen)
- → Публикует: [Заявка в идущий поток принята](events.md#student/requestApproved)
- → Отказывает ошибкой: [Уже член полиса](../polis/errors.md#polis/POLIS_ALREADY_MEMBER) (внешний модуль), [Уже участник](../polis/errors.md#polis/POLIS_ALREADY_PARTICIPANT) (внешний модуль), [Полис закрыт](../polis/errors.md#polis/POLIS_CLOSED) (внешний модуль), [Набор закрыт](../polis/errors.md#polis/POLIS_ENROLLMENT_CLOSED) (внешний модуль), [Не участник](../polis/errors.md#polis/POLIS_NOT_PARTICIPANT) (внешний модуль), [День раньше, чем можно](../polis/errors.md#polis/POLIS_PERIOD_DAY_EARLY) (внешний модуль), [Периода нет](../polis/errors.md#polis/POLIS_PERIOD_NOT_FOUND) (внешний модуль), [Человек не найден](../polis/errors.md#polis/POLIS_PERSON_UNKNOWN) (внешний модуль), [Поток не найден](errors.md#stream/STREAM_NOT_FOUND), [Поток ещё сохраняется — попробуй через минуту](errors.md#stream/STREAM_POLIS_PENDING), [Набор на поток закрыт.](errors.md#student/STUDENT_ENROLLMENT_CLOSED), [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [В потоке нет доступных шагов](errors.md#student/STUDENT_NO_STEPS), [Прошлое действие ещё записывается — попробуй через минуту](errors.md#student/STUDENT_POLIS_PENDING), [Ответ задерживается. Мы доделаем сами, а не выйдет — напишем. Нажимать ещё раз не нужно](errors.md#student/STUDENT_POLIS_SILENT), [Заявка уже рассмотрена](errors.md#student/STUDENT_REQUEST_NOT_PENDING)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [✅ Принять](../../openSchoolUi/streams/enrollmentRequest.md#approve), [✅ Принять](../../openSchoolUi/streams/index.md#enrollmentRequestTask/approve)
- ← Выполняет: [Ведёт поток](../mentor-stream/index.md#lead), [Записывается в поток](../student-path/index.md#join)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canDecideRequest` — Ментор потока: `isStreamMentor` — Ментор потока; отказ: «Недостаточно прав для решения по заявке или просьбе вернуться»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи-заявки |

### `output`

_Полей нет._
