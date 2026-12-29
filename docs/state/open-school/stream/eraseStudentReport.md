<!-- dmg-core docs gen — не править -->

# Стереть запись о своём дне в polis

Вид: UC (`useCase`) · id: `open-school/stream/eraseStudentReport` · открыт человеку

Студент просит стереть запись школы о своём дне в цели учебного проекта. Слова стираются ближайшим прогоном задания; вернуть их нельзя, день в отчётности остаётся. Повтор просьбы ничего не меняет.

Код: `platform/domain/src/stream/student/uc/erase-student-report.uc.ts`, `backend/stream/src/student/uc/erase-student-report.uc.ts`

## Связи

- → Отказывает ошибкой: [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [Такой записи нет](errors.md#student/STUDENT_REPORT_NOT_FOUND)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [🗑 Стереть](../../openSchoolUi/streams/studentReports.md#erase)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canManageReports` — Сам студент; отказ: «Записи о днях студента смотрит и стирает только он сам»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `studentId` | string (uuid) | да | Идентификатор записи студента |
| `goalId` | string (uuid) | да | Идентификатор цели учебного проекта в polis |
| `day` | string (date) | да | День записи |

### `output`

_Полей нет._
