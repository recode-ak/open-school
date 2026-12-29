<!-- dmg-core docs gen — не править -->

# Отклонить просьбу вернуться

Вид: UC (`useCase`) · id: `open-school/stream/declineReturnRequest` · открыт человеку

Отклоняет просьбу ушедшего вернуться в поток с причиной, которую он увидит; запись остаётся «ушёл», попроситься снова можно.

Код: `platform/domain/src/stream/student/uc/decline-return-request.uc.ts`, `backend/stream/src/student/uc/decline-return-request.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль), [Открыть задачу приложения](../projects/openAppTask.md) (внешний модуль)
- → Проверяет правило: [Прежнее действие доведено](student.md#noBegun)
- → Публикует: [Просьба вернуться в поток отклонена](events.md#student/returnDeclined)
- → Отказывает ошибкой: [Поток не найден](errors.md#stream/STREAM_NOT_FOUND), [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [Прошлое действие ещё записывается — попробуй через минуту](errors.md#student/STUDENT_POLIS_PENDING), [Просьба уже рассмотрена](errors.md#student/STUDENT_RETURN_NOT_PENDING)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [❌ Отклонить](../../openSchoolUi/streams/returnRequest.md#decline), [❌ Отклонить](../../openSchoolUi/streams/index.md#returnRequestTask/decline)
- ← Выполняет: [Ведёт поток](../mentor-stream/index.md#lead), [Ушёл, но может вернуться](../student-path/index.md#left)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canDecideRequest` — Ментор потока: `isStreamMentor` — Ментор потока; отказ: «Недостаточно прав для решения по заявке или просьбе вернуться»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи ушедшего |
| `reason` | string | да | Причина отказа по просьбе вернуться — для попросившегося |

### `output`

_Полей нет._
