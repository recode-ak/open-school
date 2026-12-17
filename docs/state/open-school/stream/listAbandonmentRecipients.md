<!-- dmg-core docs gen — не править -->

# Кого известить об уходе студента

Вид: UC (`useCase`) · id: `open-school/stream/listAbandonmentRecipients`

Адресаты уведомления об уходе студента: ментор потока, если студент ушёл сам; сам студент и ментор потока, если платформа записала «перестал учиться» по сроку без занятий; в остальных случаях — пусто.

Код: `platform/domain/src/stream/stream/uc/list-abandonment-recipients.uc.ts`, `backend/stream/src/stream/uc/list-abandonment-recipients.uc.ts`

## Связи

- → Работает с агрегатом: [Поток](stream.md)
- ← Получатели из UC: [Записали «перестал учиться»](../../openSchoolUi/streams/lapseRecorded.md), [Ты перестал учиться](../../openSchoolUi/streams/studentLapsed.md), [Студент покинул учёбу](../../openSchoolUi/streams/studentLeft.md)

## Свойства

- `type`: query
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `userId` | string (uuid) | да | Идентификатор пользователя |
| `who` | "self" \| "mentor" \| "platform" | да | инициатора ухода: сам, платформа по сроку без занятий; mentor — только в прежних записях |
| `cause` | "voluntary" \| "inactivity" \| "by_mentor" | да | причины ухода |

### `output`

Массив:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `mentorId` | string (uuid) | нет | Ментор потока, которому сообщают, что студент ушёл сам |
| `userId` | string (uuid) | нет | Студент, которому сообщают о записи «перестал учиться» |
| `lapseMentorId` | string (uuid) | нет | Ментор потока, которому сообщают о записи «перестал учиться» |
