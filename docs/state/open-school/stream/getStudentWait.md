<!-- dmg-core docs gen — не править -->

# Сколько ждёт запись

Вид: UC (`useCase`) · id: `open-school/stream/getStudentWait` · открыт человеку

Сколько полных суток своя запись ждёт решения ментора — по заявке в поток, просьбе вернуться или итогу; видит сам студент.

Код: `platform/domain/src/stream/student/uc/get-student-wait.uc.ts`, `backend/stream/src/student/uc/get-student-wait.uc.ts`

## Связи

- → Отказывает ошибкой: [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [Решение по этой задаче уже принято](errors.md#student/STUDENT_NOT_WAITING)
- → Работает с агрегатом: [Студент](student.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Ментору напомнили о твоей задаче](../../openSchoolUi/learning/waitNoticed.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: `canSeeWait` — Сам студент; отказ: «Сколько ждёт запись, видит только сам студент»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `studentId` | string (uuid) | да | Идентификатор записи студента |
| `what` | "enrollment" \| "return" \| "outcome" | да | чего ждёт запись: заявка в поток, просьба вернуться или итог |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `days` | integer | да | полных суток от «ждёт с» |
