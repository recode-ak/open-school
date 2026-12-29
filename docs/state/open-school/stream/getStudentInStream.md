<!-- dmg-core docs gen — не править -->

# Запись студента в потоке

Вид: UC (`useCase`) · id: `open-school/stream/getStudentInStream` · открыт человеку

Запись вызывающего в потоке с исходом и выбором «что дальше» и своя просьба вернуться (ждёт, прошлый отказ); записи нет — пусто.

Код: `platform/domain/src/stream/student/uc/get-student-in-stream.uc.ts`, `backend/stream/src/student/uc/get-student-in-stream.uc.ts`

## Связи

- → Работает с агрегатом: [Студент](student.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Урок программы](../../openSchoolUi/learning/programLesson.md), [Проект программы](../../openSchoolUi/learning/programProject.md), [Шаг программы](../../openSchoolUi/learning/programStep.md), [Шаг завершён](../../openSchoolUi/learning/stepDone.md), [📖 Программа модуля](../../openSchoolUi/learning/streamProgram.md), [📊 Прогресс студента](../../openSchoolUi/learning/studyProgress.md), [Шаг занятия](../../openSchoolUi/learning/studyStep.md), [📨 Попроситься обратно?](../../openSchoolUi/streams/returnRequestConfirm.md), [Карточка потока](../../openSchoolUi/streams/streamCard.md), [📝 Запись на поток](../../openSchoolUi/streams/streamEnroll.md), [✅ Запись прошла](../../openSchoolUi/streams/streamEnrolled.md), [🤔 Что дальше?](../../openSchoolUi/streams/streamNext.md), [✅ Выбор записан](../../openSchoolUi/streams/streamNextChosen.md), [📒 Мои записи в polis](../../openSchoolUi/streams/studentReports.md), [⏳ Тема потока скоро удалится](../../openSchoolUi/streams/topicRemovalSoon.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `student` | object (поля — в Def, отпечаток 2681) | нет | Запись вызывающего в потоке |
| `returnRequest` | object (поля — в Def, отпечаток 2187) | нет | Своя просьба вернуться: ждёт — дата подачи; прошлый отказ ментора — дата и причина; просьб не было — поля нет |
