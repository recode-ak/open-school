<!-- dmg-core docs gen — не править -->

# Моя открытая анкета курса

Вид: UC (`useCase`) · id: `open-school/wish/getOpenCourseQuestionnaire` · открыт человеку

Анкета курса, которую человек начал и не закончил, и сколько в ней осталось. Находит и перенесённую в polis.

Код: `platform/domain/src/wish/wish/uc/get-open-course-questionnaire.uc.ts`, `backend/wish/src/wish/uc/get-open-course-questionnaire.uc.ts`

## Связи

- → Вызывает UC: [Ход открытых кругов](../questionnaires/listRoundProgress.md) (внешний модуль)
- → Работает с агрегатом: [Желание](wish.md)
- ← Читает UC: [Желание пройти курс](../../openSchoolUi/courses/courseWish.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `courseId` | string (uuid) | да | Идентификатор курса |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `questionnaire` | object (поля — в Def, отпечаток 1c31) | нет | Открытая анкета; нет — открытой анкеты у человека нет |
