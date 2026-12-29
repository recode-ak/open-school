<!-- dmg-core docs gen — не править -->

# Указать исход студента

Вид: UC (`useCase`) · id: `open-school/stream/completeStudent` · открыт человеку

Фиксирует исход студента в потоке: пройден (advanced), пройден, но не освоен (not_advanced) или не пройден (unfinished).

Код: `platform/domain/src/stream/student/uc/complete-student.uc.ts`, `backend/stream/src/student/uc/complete-student.uc.ts`

## Связи

- → Вызывает UC: [Добавить участника](../polis/addParticipant.md) (внешний модуль), [Прекратить участие](../polis/endParticipation.md) (внешний модуль), [Войти из родителя](../polis/enterPolis.md) (внешний модуль), [Полис](../polis/getPolis.md) (внешний модуль), [Вступить в участники](../polis/joinPolis.md) (внешний модуль), [Уйти из участников](../polis/leaveParticipation.md) (внешний модуль), [Назвать итог](../polis/setOutcome.md) (внешний модуль), [Завести цель внутри цели](../projects/addGoal.md) (внешний модуль), [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль), [Закрыть проект выполненным](../projects/completeProject.md) (внешний модуль), [Завести проект](../projects/createProject.md) (внешний модуль), [Открыть задачу приложения](../projects/openAppTask.md) (внешний модуль), [Начать вложенную цель](../projects/startGoal.md) (внешний модуль), [Остановить проект](../projects/stopProject.md) (внешний модуль), [Люди по списку uuid](../user/getUsersByIds.md) (внешний модуль)
- → Проверяет правило: [Прежнее действие доведено](student.md#noBegun)
- → Публикует: [Студент завершил модуль потока](events.md#student/completed), [Студент выбрал, что дальше](events.md#student/nextPreferenceChosen), [Ментор сменил исход модуля](events.md#student/outcomeChanged)
- → Отказывает ошибкой: [Уже член полиса](../polis/errors.md#polis/POLIS_ALREADY_MEMBER) (внешний модуль), [Уже участник](../polis/errors.md#polis/POLIS_ALREADY_PARTICIPANT) (внешний модуль), [Полис закрыт](../polis/errors.md#polis/POLIS_CLOSED) (внешний модуль), [Набор закрыт](../polis/errors.md#polis/POLIS_ENROLLMENT_CLOSED) (внешний модуль), [Не участник](../polis/errors.md#polis/POLIS_NOT_PARTICIPANT) (внешний модуль), [День раньше, чем можно](../polis/errors.md#polis/POLIS_PERIOD_DAY_EARLY) (внешний модуль), [Периода нет](../polis/errors.md#polis/POLIS_PERIOD_NOT_FOUND) (внешний модуль), [Человек не найден](../polis/errors.md#polis/POLIS_PERSON_UNKNOWN) (внешний модуль), [Поток не найден](errors.md#stream/STREAM_NOT_FOUND), [Поток ещё сохраняется — попробуй через минуту](errors.md#stream/STREAM_POLIS_PENDING), [Нельзя завершить студента: он не учится.](errors.md#student/STUDENT_NOT_COMPLETABLE), [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [Прошлое действие ещё записывается — попробуй через минуту](errors.md#student/STUDENT_POLIS_PENDING), [Ответ задерживается. Мы доделаем сами, а не выйдет — напишем. Нажимать ещё раз не нужно](errors.md#student/STUDENT_POLIS_SILENT)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [✅ Пройден](../../openSchoolUi/mentoring/studentOutcome.md#advanced), [🟡 Пройден, но не освоен](../../openSchoolUi/mentoring/studentOutcome.md#notAdvanced), [❌ Не пройден](../../openSchoolUi/mentoring/studentOutcome.md#unfinished)
- ← Выполняет: [Ставит итоги](../mentor-stream/index.md#outcomes), [Выбирает, что дальше](../student-path/index.md#next), [Ждёт итога](../student-path/index.md#result), [Учится](../student-path/index.md#study)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canComplete` — Ментор потока или модератор: `isStreamMentor` — Ментор потока или `isModerator` — Модератор; отказ: «Недостаточно прав для завершения студента»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи студента |
| `outcome` | "advanced" \| "not_advanced" \| "unfinished" | да | исхода |

### `output`

_Полей нет._
