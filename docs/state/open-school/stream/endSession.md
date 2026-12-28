<!-- dmg-core docs gen — не править -->

# Закончить занятие

Вид: UC (`useCase`) · id: `open-school/stream/endSession` · открыт человеку

Закрывает занятие студента и возвращает его итог: длительность и число отмеченных в нём шагов.

Код: `platform/domain/src/stream/student/uc/end-session.uc.ts`, `backend/stream/src/student/uc/end-session.uc.ts`

## Связи

- → Проверяет правило: [Прежнее действие доведено](student.md#noBegun)
- → Публикует: [Занятие закончено](events.md#student/sessionClosed)
- → Отказывает ошибкой: [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [Прошлое действие ещё записывается — попробуй через минуту](errors.md#student/STUDENT_POLIS_PENDING), [Занятие уже закрыто. Начни новое в разделе «🎓 Моя учёба».](errors.md#student/STUDENT_SESSION_NOT_OPEN), [Учёба в этом потоке уже закончена — шаг отметить нельзя.](errors.md#student/STUDENT_STUDY_CLOSED)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [⏹ Завершить занятие](../../openSchoolUi/learning/sessionReminder.md#end), [⏹ Завершить занятие](../../openSchoolUi/learning/stepDone.md#end), [⏹ Завершить занятие](../../openSchoolUi/learning/studyHub.md#endSession), [⏹ Завершить занятие](../../openSchoolUi/learning/studyStep.md#end)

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
| `endedAt` | integer | да | Время окончания занятия |
| `durationMinutes` | integer | да | Полных минут занятия |
| `steps` | integer | да | Шагов, отмеченных студентом в занятии |
