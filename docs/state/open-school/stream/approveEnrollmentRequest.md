<!-- dmg-core docs gen — не править -->

# Принять заявку в поток

Вид: UC (`useCase`) · id: `open-school/stream/approveEnrollmentRequest` · открыт человеку

Принимает заявку в идущий поток: человек начинает учиться с первого шага программы потока; нельзя, если поток уже завершён.

Код: `platform/domain/src/stream/student/uc/approve-enrollment-request.uc.ts`, `backend/stream/src/student/uc/approve-enrollment-request.uc.ts`

## Связи

- → Проверяет правило: [В потоке есть шаги](student.md#streamHasSteps), [Поток открыт](student.md#streamOpen)
- → Публикует: [Заявка в идущий поток принята](events.md#student/requestApproved)
- → Отказывает ошибкой: [Поток не найден](errors.md#stream/STREAM_NOT_FOUND), [Набор на поток закрыт.](errors.md#student/STUDENT_ENROLLMENT_CLOSED), [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [В потоке нет доступных шагов](errors.md#student/STUDENT_NO_STEPS), [Заявка уже рассмотрена](errors.md#student/STUDENT_REQUEST_NOT_PENDING)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [✅ Принять](../../openSchoolUi/streams/enrollmentRequest.md#approve), [✅ Принять](../../openSchoolUi/streams/index.md#enrollmentRequestTask/approve)
- ← Выполняет: [Ведёт поток](../mentor-stream/index.md#lead), [Записывается в поток](../student-path/index.md#join)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canDecideRequest` — Ментор потока: `isStreamMentor` — Ментор потока; отказ: «Недостаточно прав для решения по заявке или просьбе вернуться»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи-заявки |

### `output`

_Полей нет._
