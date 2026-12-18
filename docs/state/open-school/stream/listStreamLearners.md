<!-- dmg-core docs gen — не править -->

# Учащиеся потока

Вид: UC (`useCase`) · id: `open-school/stream/listStreamLearners`

Студенты, которые учатся в потоке: без зачисленных, ушедших, заявок и выпускников, без повторов; потока нет — пусто.

Код: `platform/domain/src/stream/stream/uc/list-stream-learners.uc.ts`, `backend/stream/src/stream/uc/list-stream-learners.uc.ts`

## Связи

- → Работает с агрегатом: [Поток](stream.md)
- ← Получатели из UC: [🚀 Поток начался](../../openSchoolUi/streams/streamLaunched.md)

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
| `userId` | string (uuid) | да | Студент, который учится в потоке |
