<!-- dmg-core docs gen — не править -->

# Попроситься обратно в поток

Вид: UC (`useCase`) · id: `open-school/stream/requestReturn` · открыт человеку

Ушедший из идущего потока просит ментора вернуть его: просьба записывается в его запись, ментору приходит задача; примет — человек продолжит с того же шага.

Код: `platform/domain/src/stream/student/uc/request-return.uc.ts`, `backend/stream/src/student/uc/request-return.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль), [Открыть задачу приложения](../projects/openAppTask.md) (внешний модуль)
- → Проверяет правило: [Прежнее действие доведено](student.md#noBegun), [Поток идёт — для просьбы вернуться](student.md#streamRunningForReturn)
- → Публикует: [Ушедший попросился обратно в поток](events.md#student/returnRequested)
- → Отказывает ошибкой: [Поток не найден](errors.md#stream/STREAM_NOT_FOUND), [Поток ещё сохраняется — попробуй через минуту](errors.md#stream/STREAM_POLIS_PENDING), [Нельзя вернуть студента: вернуть можно только того, кто покинул учёбу или перестал учиться](errors.md#student/STUDENT_NOT_ABANDONED), [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [Прошлое действие ещё записывается — попробуй через минуту](errors.md#student/STUDENT_POLIS_PENDING), [Просьба уже отправлена — ждёт решения ментора](errors.md#student/STUDENT_RETURN_PENDING), [Поток уже не идёт — вернуться в него нельзя](errors.md#student/STUDENT_RETURN_REQUEST_CLOSED), [Ты уже учишься в этом потоке](errors.md#student/STUDENT_STUDYING_THIS_STREAM)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [📨 Попроситься обратно](../../openSchoolUi/streams/returnRequestConfirm.md#request)
- ← Выполняет: [Ушёл, но может вернуться](../student-path/index.md#left)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `isSelf` — Сам студент; отказ: «Отметить шаг, вести занятие, выйти из потока или попроситься обратно может только сам студент»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи ушедшего |

### `output`

_Полей нет._
