<!-- dmg-core docs gen — не править -->

# Урок

Вид: UC (`useCase`) · id: `open-school/course/getLesson`

Урок по идентификатору: неопубликованный виден автору и модератору модуля-владельца, остальным — отказ.

Код: `platform/domain/src/course/lesson/uc/get-lesson.uc.ts`, `backend/course/src/lesson/uc/get-lesson.uc.ts`

## Связи

- → Отказывает ошибкой: [Урок не найден](errors.md#lesson/LESSON_NOT_FOUND), [Модуль не найден](errors.md#module/MODULE_NOT_FOUND)
- → Работает с агрегатом: [Урок](lesson.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)

## Свойства

- `type`: query
- `callers`: user, guest
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `lessonId` | string (uuid) | да | Идентификатор урока |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `createdAt` | integer | да | Время создания |
| `updatedAt` | integer | да | Время изменения |
| `version` | integer | да | Версия сущности (оптимистичная блокировка) |
| `moduleId` | string (uuid) | да | Идентификатор модуля |
| `title` | string | да | Заголовок урока |
| `additional` | string | нет | Дополнительные материалы урока |
| `status` | "draft" \| "published" \| "archived" | да | Статус урока: черновик, опубликован, в архиве |
| `estimatedMinutes` | integer | нет | Оценка длительности урока в минутах |
| `stepIds` | string (uuid)[] | да | Шаги урока по порядку прохождения |
| `mentorStepIds` | string (uuid)[] | да | Шаги урока для ментора по порядку прохождения |
