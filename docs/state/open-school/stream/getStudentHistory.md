<!-- dmg-core docs gen — не править -->

# История шагов студента

Вид: UC (`useCase`) · id: `open-school/stream/getStudentHistory` · открыт человеку

Шаги студента потока по порядку выдачи: когда выдан и завершён, сколько времени ушло в занятиях, зачтён ли синхронизацией, место в программе. История публична, как прогресс студента.

Код: `platform/domain/src/stream/student/uc/get-student-history.uc.ts`, `backend/stream/src/student/uc/get-student-history.uc.ts`

## Связи

- → Отказывает ошибкой: [Поток не найден](errors.md#stream/STREAM_NOT_FOUND), [Студент не найден](errors.md#student/STUDENT_NOT_FOUND)
- → Работает с агрегатом: [Студент](student.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [📜 История шагов](../../openSchoolUi/mentoring/studentHistory.md)

## Свойства

- `type`: query
- `callers`: user, guest
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи студента |

### `output`

Массив:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `stepId` | string (uuid) | да | Идентификатор шага |
| `issuedAt` | integer | да | Время выдачи шага |
| `completedAt` | integer | нет | Время завершения шага |
| `studyMs` | number | нет | Время на шаг в занятиях, миллисекунд; пусто — шаг не завершён, зачтён синхронизацией или завершён вне занятий |
| `credited` | boolean | да | Шаг зачтён синхронизацией контента, а не пройден студентом |
| `position` | object (поля — в Def, отпечаток 84c1) | нет | Позиция шага в программе потока; шага нет в снимке — пусто |
