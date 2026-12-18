<!-- dmg-core docs gen — не править -->

# Кого известить о выводе после смены выбора

Вид: UC (`useCase`) · id: `open-school/stream/listTopicChoiceExclusions`

Кому написать о выводе из группы студентов после смены выбора «что дальше»: пользователю записи, если тема её потока удалена и оснований остаться нет; иначе пусто.

Код: `platform/domain/src/stream/student/uc/list-topic-choice-exclusions.uc.ts`, `backend/stream/src/student/uc/list-topic-choice-exclusions.uc.ts`

## Связи

- → Работает с агрегатом: [Студент](student.md)
- ← Получатели из UC: [Ты больше не в группе студентов](../../openSchoolUi/streams/topicGroupExcludedOnChoice.md)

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
