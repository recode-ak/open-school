<!-- dmg-core docs gen — не править -->

# Завершить шаг

Вид: UC (`useCase`) · id: `open-school/stream/completeStep` · открыт человеку

Отмечает шаг выполненным и выдаёт следующий; результат — уровень перехода (шаг, урок, проект, поток).

Код: `platform/domain/src/stream/student/uc/complete-step.uc.ts`, `backend/stream/src/student/uc/complete-step.uc.ts`

## Связи

- → Вызывает UC: [Добавить участника](../polis/addParticipant.md) (внешний модуль), [Прекратить участие](../polis/endParticipation.md) (внешний модуль), [Войти из родителя](../polis/enterPolis.md) (внешний модуль), [Полис](../polis/getPolis.md) (внешний модуль), [Вступить в участники](../polis/joinPolis.md) (внешний модуль), [Уйти из участников](../polis/leaveParticipation.md) (внешний модуль), [Назвать итог](../polis/setOutcome.md) (внешний модуль), [Завести цель внутри цели](../projects/addGoal.md) (внешний модуль), [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль), [Закрыть проект выполненным](../projects/completeProject.md) (внешний модуль), [Завести проект](../projects/createProject.md) (внешний модуль), [Открыть задачу приложения](../projects/openAppTask.md) (внешний модуль), [Начать вложенную цель](../projects/startGoal.md) (внешний модуль), [Остановить проект](../projects/stopProject.md) (внешний модуль), [Люди по списку uuid](../user/getUsersByIds.md) (внешний модуль)
- → Проверяет правило: [Прежнее действие доведено](student.md#noBegun)
- → Публикует: [Студент прошёл программу модуля](events.md#student/programFinished), [Занятие закончено](events.md#student/sessionClosed), [Учёба возобновлена](events.md#student/studyResumed)
- → Отказывает ошибкой: [Уже член полиса](../polis/errors.md#polis/POLIS_ALREADY_MEMBER) (внешний модуль), [Уже участник](../polis/errors.md#polis/POLIS_ALREADY_PARTICIPANT) (внешний модуль), [Полис закрыт](../polis/errors.md#polis/POLIS_CLOSED) (внешний модуль), [Набор закрыт](../polis/errors.md#polis/POLIS_ENROLLMENT_CLOSED) (внешний модуль), [Не участник](../polis/errors.md#polis/POLIS_NOT_PARTICIPANT) (внешний модуль), [День раньше, чем можно](../polis/errors.md#polis/POLIS_PERIOD_DAY_EARLY) (внешний модуль), [Периода нет](../polis/errors.md#polis/POLIS_PERIOD_NOT_FOUND) (внешний модуль), [Человек не найден](../polis/errors.md#polis/POLIS_PERSON_UNKNOWN) (внешний модуль), [Поток не найден](errors.md#stream/STREAM_NOT_FOUND), [Поток ещё сохраняется — попробуй через минуту](errors.md#stream/STREAM_POLIS_PENDING), [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [Прошлое действие ещё записывается — попробуй через минуту](errors.md#student/STUDENT_POLIS_PENDING), [Ответ задерживается. Мы доделаем сами, а не выйдет — напишем. Нажимать ещё раз не нужно](errors.md#student/STUDENT_POLIS_SILENT), [Сначала начни занятие — шаг отмечается только внутри занятия.](errors.md#student/STUDENT_SESSION_REQUIRED), [Шаг уже выдан этому студенту.](errors.md#student/STUDENT_STEP_ALREADY_ISSUED), [Отметить можно только текущий шаг.](errors.md#student/STUDENT_STEP_NOT_CURRENT), [Шаг не найден в структуре потока](errors.md#student/STUDENT_STEP_NOT_IN_STREAM), [Нельзя завершить шаг: он не был выдан студенту.](errors.md#student/STUDENT_STEP_NOT_ISSUED), [Учёба в этом потоке уже закончена — шаг отметить нельзя.](errors.md#student/STUDENT_STUDY_CLOSED)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [✅ Выполнено](../../openSchoolUi/learning/studyStep.md#complete)
- ← Выполняет: [Учится](../student-path/index.md#study)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `isSelf` — Сам студент; отказ: «Отметить шаг, вести занятие, выйти из потока или попроситься обратно может только сам студент»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `studentId` | string (uuid) | да | Идентификатор записи студента |
| `streamId` | string (uuid) | да | Идентификатор потока |
| `stepId` | string (uuid) | да | Идентификатор шага |

### `output`

Вариант 1:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `level` | "step" | да | уровня: шаг |
| `currentStepId` | string (uuid) | да | Идентификатор следующего шага |

Вариант 2:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `level` | "lesson" | да | уровня: урок |
| `currentStepId` | string (uuid) | да | Идентификатор следующего шага |
| `completedLessonId` | string (uuid) | да | Идентификатор завершённого урока |

Вариант 3:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `level` | "project" | да | уровня: проект |
| `currentStepId` | string (uuid) | да | Идентификатор следующего шага |
| `completedProjectId` | string (uuid) | да | Идентификатор завершённого проекта |

Вариант 4:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `level` | "stream" | да | уровня: поток |
| `completed` | boolean | да | шаги потока закончились |

Вариант 5:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `level` | "already_completed" | да | уровня: шаг уже завершён |
| `currentStepId` | string (uuid) | да | Идентификатор текущего шага студента |
