<!-- dmg-core docs gen — не править -->

# Начать занятие

Вид: UC (`useCase`) · id: `open-school/stream/startSession` · открыт человеку

Открывает занятие студента: шаги отмечаются только внутри занятия, бездействие закрывает его по таймеру; открытое занятие в другом потоке человека закрывает с итогом, как «Закончить». Идущую паузу занятие кончает.

Код: `platform/domain/src/stream/student/uc/start-session.uc.ts`, `backend/stream/src/student/uc/start-session.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль), [Открыть задачу приложения](../projects/openAppTask.md) (внешний модуль)
- → Проверяет правило: [Прежнее действие доведено](student.md#noBegun)
- → Публикует: [Занятие закончено](events.md#student/sessionClosed), [Учёба возобновлена](events.md#student/studyResumed)
- → Отказывает ошибкой: [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [Прошлое действие ещё записывается — попробуй через минуту](errors.md#student/STUDENT_POLIS_PENDING), [Поток ещё не начался — занятия откроются со стартом.](errors.md#student/STUDENT_STREAM_NOT_STARTED), [Учёба в этом потоке уже закончена — шаг отметить нельзя.](errors.md#student/STUDENT_STUDY_CLOSED)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [▶️ Начать занятие](../../openSchoolUi/learning/stepDone.md#begin), [▶️ Продолжить занятие](../../openSchoolUi/learning/studyHub.md#resumeSession), [▶️ Начать занятие](../../openSchoolUi/learning/studyHub.md#startSession), [▶️ Начать занятие](../../openSchoolUi/learning/studyStep.md#begin)
- ← Выполняет: [Студент решает, что делать](../idle/index.md#decides), [Учится](../student-path/index.md#study)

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

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `startedAt` | integer | да | Время начала занятия |
| `reused` | boolean | да | занятие уже шло — продолжено |
| `closedElsewhere` | object (поля — в Def, отпечаток afde) | нет | Итог занятия, закрытого началом или возвратом занятия в другом потоке |
| `pauseEnded` | object (поля — в Def, отпечаток c55e) | нет | Пауза, которую кончило это действие; нет — паузы не было |
