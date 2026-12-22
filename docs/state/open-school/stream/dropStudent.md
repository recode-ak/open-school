<!-- dmg-core docs gen — не править -->

# Выйти из потока

Вид: UC (`useCase`) · id: `open-school/stream/dropStudent` · открыт человеку

Студент сам покидает учёбу в потоке — по своему решению.

Код: `platform/domain/src/stream/student/uc/drop-student.uc.ts`, `backend/stream/src/student/uc/drop-student.uc.ts`

## Связи

- → Публикует: [Студент ушёл с учёбы](events.md#student/abandoned)
- → Отказывает ошибкой: [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [Студент уже не учится в потоке.](errors.md#student/STUDENT_NOT_STUDYING)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [🚪 Покинуть учёбу](../../openSchoolUi/learning/pauseTerm.md#drop), [🚪 Покинуть учёбу](../../openSchoolUi/learning/index.md#studyStalledTask/drop), [🚪 Покинуть учёбу](../../openSchoolUi/streams/streamCard.md#drop)
- ← Выполняет: [Студент решает, что делать](../idle/index.md#decides), [Ждёт итога](../student-path/index.md#result), [Ждёт запуска потока](../student-path/index.md#start), [Учится](../student-path/index.md#study)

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

_Полей нет._
