<!-- dmg-core docs gen — не править -->

# Выйти из потока

Вид: UC (`useCase`) · id: `open-school/stream/dropStudent` · открыт человеку

Студент сам покидает учёбу в потоке — по своему решению.

Код: `platform/domain/src/stream/student/uc/drop-student.uc.ts`, `backend/stream/src/student/uc/drop-student.uc.ts`

## Связи

- → Вызывает UC: [Добавить участника](../polis/addParticipant.md) (внешний модуль), [Прекратить участие](../polis/endParticipation.md) (внешний модуль), [Войти из родителя](../polis/enterPolis.md) (внешний модуль), [Полис](../polis/getPolis.md) (внешний модуль), [Вступить в участники](../polis/joinPolis.md) (внешний модуль), [Уйти из участников](../polis/leaveParticipation.md) (внешний модуль), [Назвать итог](../polis/setOutcome.md) (внешний модуль), [Завести цель внутри цели](../projects/addGoal.md) (внешний модуль), [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль), [Закрыть проект выполненным](../projects/completeProject.md) (внешний модуль), [Завести проект](../projects/createProject.md) (внешний модуль), [Открыть задачу приложения](../projects/openAppTask.md) (внешний модуль), [Начать вложенную цель](../projects/startGoal.md) (внешний модуль), [Остановить проект](../projects/stopProject.md) (внешний модуль), [Люди по списку uuid](../user/getUsersByIds.md) (внешний модуль)
- → Проверяет правило: [Прежнее действие доведено](student.md#noBegun)
- → Публикует: [Студент ушёл с учёбы](events.md#student/abandoned)
- → Отказывает ошибкой: [Уже член полиса](../polis/errors.md#polis/POLIS_ALREADY_MEMBER) (внешний модуль), [Уже участник](../polis/errors.md#polis/POLIS_ALREADY_PARTICIPANT) (внешний модуль), [Полис закрыт](../polis/errors.md#polis/POLIS_CLOSED) (внешний модуль), [Набор закрыт](../polis/errors.md#polis/POLIS_ENROLLMENT_CLOSED) (внешний модуль), [Не участник](../polis/errors.md#polis/POLIS_NOT_PARTICIPANT) (внешний модуль), [День раньше, чем можно](../polis/errors.md#polis/POLIS_PERIOD_DAY_EARLY) (внешний модуль), [Периода нет](../polis/errors.md#polis/POLIS_PERIOD_NOT_FOUND) (внешний модуль), [Человек не найден](../polis/errors.md#polis/POLIS_PERSON_UNKNOWN) (внешний модуль), [Поток ещё сохраняется — попробуй через минуту](errors.md#stream/STREAM_POLIS_PENDING), [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [Студент уже не учится в потоке.](errors.md#student/STUDENT_NOT_STUDYING), [Прошлое действие ещё записывается — попробуй через минуту](errors.md#student/STUDENT_POLIS_PENDING), [Ответ задерживается. Мы доделаем сами, а не выйдет — напишем. Нажимать ещё раз не нужно](errors.md#student/STUDENT_POLIS_SILENT)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [🚪 Покинуть учёбу](../../openSchoolUi/learning/pauseTerm.md#drop), [🚪 Покинуть учёбу](../../openSchoolUi/learning/index.md#studyStalledTask/drop), [🚪 Покинуть учёбу](../../openSchoolUi/streams/streamCard.md#drop)
- ← Выполняет: [Студент решает, что делать](../idle/index.md#decides), [Ждёт итога](../student-path/index.md#result), [Ждёт запуска потока](../student-path/index.md#start), [Учится](../student-path/index.md#study)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `isSelf` — Сам студент; отказ: «Отметить шаг, вести занятие, выйти из потока или попроситься обратно может только сам студент»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи студента |

### `output`

_Полей нет._
