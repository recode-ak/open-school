<!-- dmg-core docs gen — не править -->

# Спросить агента

Вид: UC (`useCase`) · id: `open-school/agent/ask` · открыт человеку

Задаёт агенту вопрос в текущем или новом разговоре.

## Связи

- → Читает для агента: [Кто я](../member/getMe.md), [Прогресс студентов потока](../stream/getStreamProgress.md), [История шагов студента](../stream/getStudentHistory.md), [Прогресс студента](../stream/getStudentProgress.md), [Учёба человека](../stream/getUserStudy.md), [Мои записи](../stream/listOwnStudents.md), [Люди по списку uuid](../user/getUsersByIds.md) (внешний модуль)
- → Работает с агрегатом: [Разговор](talk.md)
- ← Вызывает UC: [Спросить](../../openSchoolUi/agent/agent.md#ask)

## Свойства

- `type`: command
- `callers`: user
- `personal`: true
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `text` | string | да | Вопрос человека | чувствительное |
| `fresh` | boolean | да | Начать разговор заново |  |

### `output`

Вариант 1:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `outcome` | "answered" | да | Ответ готов |

Вариант 2:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `outcome` | "failed" | да | Ответить не получилось |
