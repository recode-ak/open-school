<!-- dmg-core docs gen — не править -->

# Использование курса

Вид: UC (`useCase`) · id: `open-school/stream/getCourseUsage` · открыт человеку

Шаги программы курса и проведённые потоки по его модулям (набор не считается): число потоков, различных школ и менторов.

Код: `platform/domain/src/stream/stream/uc/get-course-usage.uc.ts`, `backend/stream/src/stream/uc/get-course-usage.uc.ts`

## Связи

- → Вызывает UC: [Курс](../course/getCourse.md), [Снимок контента модуля](../course/getModuleSnapshot.md)
- → Отказывает ошибкой: [Курс не найден](../course/errors.md#course/COURSE_NOT_FOUND), [Модуль не найден](../course/errors.md#module/MODULE_NOT_FOUND)
- → Работает с агрегатом: [Поток](stream.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [✍️ Авторство](../../openSchoolUi/profile/profileAuthoring.md)

## Свойства

- `type`: query
- `callers`: user, guest
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `courseId` | string (uuid) | да | Идентификатор курса |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `steps` | integer | да | Шагов в программе курса: сумма шагов снимков его модулей |
| `streams` | integer | да | Проведённых потоков по модулям курса (набор не считается) |
| `schools` | integer | да | Различных школ проведённых потоков |
| `mentors` | integer | да | Различных менторов проведённых потоков |
