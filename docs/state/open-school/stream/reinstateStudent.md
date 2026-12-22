<!-- dmg-core docs gen — не править -->

# Вернуть студента в поток

Вид: UC (`useCase`) · id: `open-school/stream/reinstateStudent` · открыт человеку

Возвращает выбывшего студента в идущий поток: он снова учится с прежними шагами, причина ухода снимается, бездействие считается от возврата; нельзя, если поток не идёт.

Код: `platform/domain/src/stream/student/uc/reinstate-student.uc.ts`, `backend/stream/src/student/uc/reinstate-student.uc.ts`

## Связи

- → Проверяет правило: [Поток идёт](student.md#streamRunning)
- → Публикует: [Студент возвращён в поток](events.md#student/reinstated)
- → Отказывает ошибкой: [Поток не найден](errors.md#stream/STREAM_NOT_FOUND), [Нельзя вернуть студента: вернуть можно только того, кто покинул учёбу или перестал учиться](errors.md#student/STUDENT_NOT_ABANDONED), [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [Вернуть студента можно, пока поток идёт](errors.md#student/STUDENT_RETURN_CLOSED)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [✅ Принять](../../openSchoolUi/streams/returnRequest.md#approve), [✅ Принять](../../openSchoolUi/streams/index.md#returnRequestTask/approve), [↩️ Вернуть в поток](../../openSchoolUi/streams/studentCard.md#reinstate)
- ← Выполняет: [Ведёт поток](../mentor-stream/index.md#lead), [Ушёл, но может вернуться](../student-path/index.md#left)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canReinstate` — Ментор потока: `isStreamMentor` — Ментор потока; отказ: «Недостаточно прав для возврата студента в поток»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи студента |

### `output`

_Полей нет._
