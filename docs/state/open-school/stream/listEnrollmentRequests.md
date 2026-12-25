<!-- dmg-core docs gen — не править -->

# Заявки в поток

Вид: UC (`useCase`) · id: `open-school/stream/listEnrollmentRequests` · открыт человеку

Заявки в идущий поток и просьбы ушедших вернуться, по которым ментор ещё не решил, — давние первыми.

Код: `platform/domain/src/stream/student/uc/list-enrollment-requests.uc.ts`, `backend/stream/src/student/uc/list-enrollment-requests.uc.ts`

## Связи

- → Отказывает ошибкой: [Поток не найден](errors.md#stream/STREAM_NOT_FOUND)
- → Работает с агрегатом: [Студент](student.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [📨 Заявка в поток](../../openSchoolUi/streams/enrollmentRequest.md), [Заявка в идущий поток](../../openSchoolUi/streams/index.md#enrollmentRequestTask), [📨 Заявки](../../openSchoolUi/streams/enrollmentRequests.md), [↩️ Просьба вернуться](../../openSchoolUi/streams/returnRequest.md), [Просьба вернуться в поток](../../openSchoolUi/streams/index.md#returnRequestTask), [Карточка потока](../../openSchoolUi/streams/streamCard.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: `canDecideRequests` — Ментор потока: `isStreamMentor` — Ментор потока; отказ: «Недостаточно прав для просмотра заявок в поток»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `requests` | object[] (поля — в Def, отпечаток 600c) | да | Ждущие заявки и просьбы вернуться: давние первыми |
