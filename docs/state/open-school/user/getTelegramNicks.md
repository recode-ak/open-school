<!-- dmg-core docs gen — не править -->

# Ники Telegram пользователей

Вид: UC (`useCase`) · id: `open-school/user/getTelegramNicks` · открыт человеку

Ники тех из переданных пользователей, у кого они есть, — чтобы написать человеку в Telegram; порядок — как во входе.

Код: `platform/domain/src/user/user/uc/get-telegram-nicks.uc.ts`, `backend/user/src/user/uc/get-telegram-nicks.uc.ts`

## Связи

- → Работает с агрегатом: [Пользователь](user.md)
- ← Читает UC: [Приглашение на поток](../../openSchoolUi/courses/streamInvite.md), [👤 Профиль](../../openSchoolUi/profile/profile.md), [📨 Заявка в поток](../../openSchoolUi/streams/enrollmentRequest.md), [Участники без основания](../../openSchoolUi/streams/groupOutsiders.md), [↩️ Просьба вернуться](../../openSchoolUi/streams/returnRequest.md), [Карточка потока](../../openSchoolUi/streams/streamCard.md), [📝 Запись на поток](../../openSchoolUi/streams/streamEnroll.md), [📋 Мои задачи](../../openSchoolUi/tasks/myTasks.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userIds` | string (uuid)[] | да | Пользователи, чьи ники нужны |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `nicks` | object[] (поля — в Def) | да | Ники пользователей, у которых они есть |
