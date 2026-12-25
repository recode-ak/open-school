<!-- dmg-core docs gen — не править -->

# Ссылка в группу студентов

Вид: UC (`useCase`) · id: `open-school/stream/getGroupInvite` · открыт человеку

Ссылка школы на группу студентов — для кнопки «Войти в группу» у того, у кого есть основание остаться в группе.

Код: `platform/domain/src/stream/group-participant/uc/get-group-invite.uc.ts`, `backend/stream/src/group-participant/uc/get-group-invite.uc.ts`

## Связи

- → Работает с агрегатом: [Участник группы студентов школы](group-participant.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Заявка принята](../../openSchoolUi/streams/enrollmentApproved.md), [Тебя приняли в группу](../../openSchoolUi/streams/groupJoinApproved.md), [Карточка потока](../../openSchoolUi/streams/streamCard.md), [✅ Запись прошла](../../openSchoolUi/streams/streamEnrolled.md), [Возврат в поток](../../openSchoolUi/streams/studentReinstated.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: без ограничений

### `input`

_Полей нет._

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `inviteUrl` | string | нет | Ссылка на группу студентов школы |
