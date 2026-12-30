<!-- dmg-core docs gen — не править -->

# Состав потока

Вид: UC (`useCase`) · id: `open-school/stream/getStreamMembers` · открыт человеку

Поток, его ментор и студенты со статусами и признаком «не начинал»; потока нет — пусто.

Код: `platform/domain/src/stream/stream/uc/get-stream-members.uc.ts`, `backend/stream/src/stream/uc/get-stream-members.uc.ts`

## Связи

- → Работает с агрегатом: [Поток](stream.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Вызывает UC: [Закрыть круги вернувшихся](../peer-review/index.md#closeReturnedRounds), [Создать кампанию по судьбе студента](../peer-review/index.md#createStudentCampaign), [Отзывы потока](../peer-review/listStreamReviews.md), [Открыть пропущенные окна отзывов](../peer-review/index.md#openMissedWindows)
- ← Читает UC: [💬 Отзывы потока](../../openSchoolUi/peer-review/scopeReviews.md), [Поток можно завершить](../../openSchoolUi/streams/index.md#completableTask), [Пора запустить поток](../../openSchoolUi/streams/index.md#startDueTask), [Карточка потока](../../openSchoolUi/streams/streamCard.md)

## Свойства

- `type`: query
- `callers`: system, user, guest
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `polisId` | string (uuid) | да | Идентификатор полиса потока |
| `title` | string | да | Заголовок потока |
| `startDate` | integer | да | Время начала потока |
| `mentorId` | string (uuid) | да | Идентификатор ментора потока |
| `students` | object[] (поля — в Def, отпечаток 9280) | да | Студенты потока со статусами |
| `roster` | object[] (поля — в Def, отпечаток 519d) | нет | Отставание каждого студента на момент запроса: время без активности (без пауз) и уровень |
