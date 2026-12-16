<!-- dmg-core docs gen — не править -->

# Ментор потока

Вид: UC (`useCase`) · id: `open-school/stream/listStreamMentors`

Ментор потока — для получателей уведомлений о студентах этого потока; потока нет — пусто.

Код: `platform/domain/src/stream/stream/uc/list-stream-mentors.uc.ts`, `backend/stream/src/stream/uc/list-stream-mentors.uc.ts`

## Связи

- → Работает с агрегатом: [Поток](stream.md)
- ← Получатели из UC: [Студент не занимается — скоро запись](../../openSchoolUi/streams/lapseReported.md), [🏁 Студент прошёл программу](../../openSchoolUi/streams/programFinished.md), [Новый студент](../../openSchoolUi/streams/studentEnrolled.md)

## Свойства

- `type`: query
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

### `output`

Массив:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `mentorId` | string (uuid) | да | Идентификатор ментора потока |
