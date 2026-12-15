<!-- dmg-core docs gen — не править -->

# Выйти из потока

Вид: UC (`useCase`) · id: `open-school/stream/dropStudent` · открыт человеку

Снимает вызывающего студента с учёбы по его собственному решению.

Код: `platform/domain/src/stream/student/uc/drop-student.uc.ts`, `backend/stream/src/student/uc/drop-student.uc.ts`

## Связи

- → Публикует: [Студент снят с учёбы](events.md#student/abandoned)
- → Отказывает ошибкой: [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [Нельзя снять студента с учёбы: он уже не учится.](errors.md#student/STUDENT_NOT_STUDYING)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [🚪 Покинуть учёбу](../../openSchoolUi/learning/index.md#studyStalledTask/drop), [🚪 Покинуть учёбу](../../openSchoolUi/streams/streamCard.md#drop)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `isSelf` — Сам студент; отказ: «Отметить шаг, вести занятие или выйти из потока может только сам студент»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи студента |

### `output`

_Полей нет._
