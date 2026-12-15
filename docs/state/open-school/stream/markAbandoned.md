<!-- dmg-core docs gen — не править -->

# Снять студента с учёбы

Вид: UC (`useCase`) · id: `open-school/stream/markAbandoned` · открыт человеку

Снимает студента с учёбы по решению ментора: из-за бездействия или по его усмотрению.

Код: `platform/domain/src/stream/student/uc/mark-abandoned.uc.ts`, `backend/stream/src/student/uc/mark-abandoned.uc.ts`

## Связи

- → Публикует: [Студент снят с учёбы](events.md#student/abandoned)
- → Отказывает ошибкой: [Поток не найден](errors.md#stream/STREAM_NOT_FOUND), [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [Нельзя снять студента с учёбы: он уже не учится.](errors.md#student/STUDENT_NOT_STUDYING)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [⛔ Снять с учёбы](../../openSchoolUi/mentoring/studentOutcome.md#abandon)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canMarkAbandoned` — Ментор потока или администратор: `isStreamMentor` — Ментор потока или `isAdmin` — Администратор; отказ: «Недостаточно прав для снятия студента с учёбы»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи студента |
| `cause` | "inactivity" \| "by_mentor" | да | причины снятия |

### `output`

_Полей нет._
