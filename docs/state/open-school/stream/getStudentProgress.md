<!-- dmg-core docs gen — не править -->

# Прогресс студента

Вид: UC (`useCase`) · id: `open-school/stream/getStudentProgress` · открыт человеку

Запись студента и расчёты прогресса по программе потока: модуль, проекты, карточка, пауза в учёбе (идущая, счёт и остаток за поток), дерево навигации, шаг и урок. Прогресс студентов публичен (решение Нурболата 2026-11-28).

Код: `platform/domain/src/stream/student/uc/get-student-progress.uc.ts`, `backend/stream/src/student/uc/get-student-progress.uc.ts`

## Связи

- → Отказывает ошибкой: [Студент не найден](errors.md#student/STUDENT_NOT_FOUND)
- → Работает с агрегатом: [Студент](student.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Урок программы](../../openSchoolUi/learning/programLesson.md), [Проект программы](../../openSchoolUi/learning/programProject.md), [Шаг программы](../../openSchoolUi/learning/programStep.md), [Шаг завершён](../../openSchoolUi/learning/stepDone.md), [📖 Программа модуля](../../openSchoolUi/learning/streamProgram.md), [🎓 Моя учёба](../../openSchoolUi/learning/studyHub.md), [📊 Прогресс студента](../../openSchoolUi/learning/studyProgress.md), [Шаг занятия](../../openSchoolUi/learning/studyStep.md), [Пора поставить итог](../../openSchoolUi/mentoring/index.md#outcomeDueTask), [📜 История шагов](../../openSchoolUi/mentoring/studentHistory.md), [🎯 Итог](../../openSchoolUi/mentoring/studentOutcome.md), [Ты больше не в группе студентов](../../openSchoolUi/streams/alumniGroupExcluded.md), [↩️ Просьба вернуться](../../openSchoolUi/streams/returnRequest.md), [Просьба вернуться в поток](../../openSchoolUi/streams/index.md#returnRequestTask), [Карточка потока](../../openSchoolUi/streams/streamCard.md), [🎓 Карточка студента](../../openSchoolUi/streams/studentCard.md), [Возврат в поток](../../openSchoolUi/streams/studentReinstated.md)

## Свойства

- `type`: query
- `callers`: user, guest
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `studentId` | string (uuid) | да | Идентификатор записи студента |
| `stepId` | string (uuid) | нет | Шаг, для которого нужны позиция и прогресс урока |
| `lessonId` | string (uuid) | нет | Урок, шаги которого нужны |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `student` | object (поля — в Def, отпечаток 2681) | да | Студент потока: запись, исход и ответы вопросов агрегата |
| `progress` | object (поля — в Def, отпечаток 6922) | нет | Расчёты по снимку контента потока |
