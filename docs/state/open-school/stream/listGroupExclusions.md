<!-- dmg-core docs gen — не править -->

# Кого исключить из группы студентов

Вид: UC (`useCase`) · id: `open-school/stream/listGroupExclusions`

Кого исключить из группы студентов школы по уходу, смене выбора или «Убрать» при пересмотре: пользователя записи, если у него нет оснований остаться (из записей, убранных одним «Убрать», — по последней); основание есть или записи нет — пусто.

Код: `platform/domain/src/stream/student/uc/list-group-exclusions.uc.ts`, `backend/stream/src/student/uc/list-group-exclusions.uc.ts`

## Связи

- → Работает с агрегатом: [Студент](student.md)
- ← Читает UC: [Исключить выпускника после «Убрать»](../../index.md#openSchoolBot/reaction-alumniRemovalExclusion), [Исключить ушедшего из группы студентов](../../index.md#openSchoolBot/reaction-studentExclusion), [Пересчитать группу после смены выбора «что дальше»](../../index.md#openSchoolBot/reaction-studentPreferenceExclusion)
- ← Получатели из UC: [Ты больше не в группе студентов](../../openSchoolUi/streams/alumniGroupExcluded.md)

## Свойства

- `type`: query
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `studentId` | string (uuid) | да | Идентификатор записи студента |

### `output`

Массив:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `community` | "students" | да | Ключ сообщества группы студентов школы |
| `person` | string (uuid) | да | Идентификатор исключаемого |
