<!-- dmg-core docs gen — не править -->

# Записи о своих днях в polis

Вид: UC (`useCase`) · id: `open-school/stream/listStudentReports` · открыт человеку

Что школа записала в polis о днях студента на этом потоке за последний год, свежие сверху: день, учебный проект, слова. Просьба стереть принята — запись отмечена; стёртая остаётся без слов. polis молчит — отказ «сервис недоступен».

Код: `platform/domain/src/stream/student/uc/list-student-reports.uc.ts`, `backend/stream/src/student/uc/list-student-reports.uc.ts`

## Связи

- → Вызывает UC: [Что сделал человек за дни](../reports/listPersonReports.md) (внешний модуль)
- → Отказывает ошибкой: [Студент не найден](errors.md#student/STUDENT_NOT_FOUND)
- → Работает с агрегатом: [Студент](student.md)
- ← Читает UC: [📒 Мои записи в polis](../../openSchoolUi/streams/studentReports.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: `canManageReports` — Сам студент; отказ: «Записи о днях студента смотрит и стирает только он сам»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `studentId` | string (uuid) | да | Идентификатор записи студента |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `records` | object[] (поля — в Def, отпечаток cb70) | да | Записи о днях студента, свежие сверху |
