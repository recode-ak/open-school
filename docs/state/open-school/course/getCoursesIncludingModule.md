<!-- dmg-core docs gen — не править -->

# Курсы, включающие модуль

Вид: UC (`useCase`) · id: `open-school/course/getCoursesIncludingModule`

Какие из переданных курсов включают модуль в свою программу, в том числе исторически, — для других модулей.

Код: `platform/domain/src/course/course/uc/get-courses-including-module.uc.ts`, `backend/course/src/course/uc/get-courses-including-module.uc.ts`

## Связи

- → Работает с агрегатом: [Курс](course.md)
- ← Вызывает UC: [Менторы курса](../stream/listCourseMentors.md), [Отметить желание реализованным](../wish/index.md#fulfillWish), [Анкета подавшего заявку](../wish/getRequestQuestionnaire.md)

## Свойства

- `type`: query
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `moduleId` | string (uuid) | да | Идентификатор модуля |
| `courseIds` | string (uuid)[] | да | Курсы-кандидаты, принадлежность которым проверяется |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `courseIds` | string (uuid)[] | да | Те из курсов-кандидатов, которые включают модуль |
