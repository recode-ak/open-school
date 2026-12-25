<!-- dmg-core docs gen — не править -->

# У кого закрыта личка бота

Вид: UC (`useCase`) · id: `open-school/member/listClosedChannels` · открыт человеку

Те из переданных людей, кому бот не может написать в личку; порядок — как во входе.

Код: `platform/domain/src/member/member/uc/list-closed-channels.uc.ts`, `backend/member/src/member/uc/list-closed-channels.uc.ts`

## Связи

- → Работает с агрегатом: [Участник](member.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Участники без основания](../../openSchoolUi/streams/groupOutsiders.md), [📋 Мои задачи](../../openSchoolUi/tasks/myTasks.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userIds` | string (uuid)[] | да | Люди, о чьей личке вопрос |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userIds` | string (uuid)[] | да | Люди, у которых личка бота закрыта |
