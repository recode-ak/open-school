<!-- dmg-core docs gen — не править -->

# Отклонить заявку в поток

Вид: UC (`useCase`) · id: `open-school/stream/declineEnrollmentRequest` · открыт человеку

Отклоняет заявку в идущий поток с причиной, которую увидит заявитель; человек может подать заявку снова.

Код: `platform/domain/src/stream/student/uc/decline-enrollment-request.uc.ts`, `backend/stream/src/student/uc/decline-enrollment-request.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль), [Открыть задачу приложения](../projects/openAppTask.md) (внешний модуль)
- → Проверяет правило: [Прежнее действие доведено](student.md#noBegun)
- → Публикует: [Заявка в идущий поток отклонена](events.md#student/requestDeclined)
- → Отказывает ошибкой: [Поток не найден](errors.md#stream/STREAM_NOT_FOUND), [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [Прошлое действие ещё записывается — попробуй через минуту](errors.md#student/STUDENT_POLIS_PENDING), [Заявка уже рассмотрена](errors.md#student/STUDENT_REQUEST_NOT_PENDING)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [❌ Отклонить](../../openSchoolUi/streams/enrollmentRequest.md#decline), [❌ Отклонить](../../openSchoolUi/streams/index.md#enrollmentRequestTask/decline)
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
| `reason` | string | да | Причина отклонения заявки — для заявителя |

### `output`

_Полей нет._
