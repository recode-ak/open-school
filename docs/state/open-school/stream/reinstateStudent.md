<!-- dmg-core docs gen — не править -->

# Вернуть студента в поток

Вид: UC (`useCase`) · id: `open-school/stream/reinstateStudent` · открыт человеку

Возвращает выбывшего студента в идущий поток: он снова учится с прежними шагами, причина ухода снимается, бездействие считается от возврата; нельзя, если поток не идёт.

Код: `platform/domain/src/stream/student/uc/reinstate-student.uc.ts`, `backend/stream/src/student/uc/reinstate-student.uc.ts`

## Связи

- → Вызывает UC: [Добавить участника](../polis/addParticipant.md) (внешний модуль), [Прекратить участие](../polis/endParticipation.md) (внешний модуль), [Войти из родителя](../polis/enterPolis.md) (внешний модуль), [Полис](../polis/getPolis.md) (внешний модуль), [Вступить в участники](../polis/joinPolis.md) (внешний модуль), [Уйти из участников](../polis/leaveParticipation.md) (внешний модуль), [Назвать итог](../polis/setOutcome.md) (внешний модуль), [Завести цель внутри цели](../projects/addGoal.md) (внешний модуль), [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль), [Закрыть проект выполненным](../projects/completeProject.md) (внешний модуль), [Завести проект](../projects/createProject.md) (внешний модуль), [Открыть задачу приложения](../projects/openAppTask.md) (внешний модуль), [Начать вложенную цель](../projects/startGoal.md) (внешний модуль), [Остановить проект](../projects/stopProject.md) (внешний модуль), [Люди по списку uuid](../user/getUsersByIds.md) (внешний модуль)
- → Проверяет правило: [Прежнее действие доведено](student.md#noBegun), [Поток идёт](student.md#streamRunning)
- → Публикует: [Студент возвращён в поток](events.md#student/reinstated)
- → Отказывает ошибкой: [Уже член полиса](../polis/errors.md#polis/POLIS_ALREADY_MEMBER) (внешний модуль), [Уже участник](../polis/errors.md#polis/POLIS_ALREADY_PARTICIPANT) (внешний модуль), [Полис закрыт](../polis/errors.md#polis/POLIS_CLOSED) (внешний модуль), [Набор закрыт](../polis/errors.md#polis/POLIS_ENROLLMENT_CLOSED) (внешний модуль), [Не участник](../polis/errors.md#polis/POLIS_NOT_PARTICIPANT) (внешний модуль), [День раньше, чем можно](../polis/errors.md#polis/POLIS_PERIOD_DAY_EARLY) (внешний модуль), [Периода нет](../polis/errors.md#polis/POLIS_PERIOD_NOT_FOUND) (внешний модуль), [Человек не найден](../polis/errors.md#polis/POLIS_PERSON_UNKNOWN) (внешний модуль), [Поток не найден](errors.md#stream/STREAM_NOT_FOUND), [Поток ещё сохраняется — попробуй через минуту](errors.md#stream/STREAM_POLIS_PENDING), [Нельзя вернуть студента: вернуть можно только того, кто покинул учёбу или перестал учиться](errors.md#student/STUDENT_NOT_ABANDONED), [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [Прошлое действие ещё записывается — попробуй через минуту](errors.md#student/STUDENT_POLIS_PENDING), [Ответ задерживается. Мы доделаем сами, а не выйдет — напишем. Нажимать ещё раз не нужно](errors.md#student/STUDENT_POLIS_SILENT), [Вернуть студента можно, пока поток идёт](errors.md#student/STUDENT_RETURN_CLOSED)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [✅ Принять](../../openSchoolUi/streams/returnRequest.md#approve), [✅ Принять](../../openSchoolUi/streams/index.md#returnRequestTask/approve), [↩️ Вернуть в поток](../../openSchoolUi/streams/studentCard.md#reinstate)
- ← Выполняет: [Ведёт поток](../mentor-stream/index.md#lead), [Ушёл, но может вернуться](../student-path/index.md#left)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canReinstate` — Ментор потока: `isStreamMentor` — Ментор потока; отказ: «Недостаточно прав для возврата студента в поток»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи студента |

### `output`

_Полей нет._
