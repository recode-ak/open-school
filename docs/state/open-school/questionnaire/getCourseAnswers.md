<!-- dmg-core docs gen — не править -->

# Ответы анкеты курса

Вид: UC (`useCase`) · id: `open-school/questionnaire/getCourseAnswers`

Ответы человека по вопросам последней завершённой анкеты одного из курсов — для модуля-владельца, который сам решил право читающего.

Код: `platform/domain/src/questionnaire/questionnaire/uc/get-course-answers.uc.ts`, `backend/questionnaire/src/questionnaire/uc/get-course-answers.uc.ts`

## Связи

- → Работает с агрегатом: [Анкета](questionnaire.md)
- ← Вызывает UC: [Анкета подавшего заявку](../wish/getRequestQuestionnaire.md)

## Свойства

- `type`: query
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `respondentId` | string (uuid) | да | Идентификатор респондента |
| `courseIds` | string (uuid)[] | да | Курсы, анкеты которых подходят |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `questionnaire` | object (поля — в Def, отпечаток 7641) | нет | Поздняя завершённая обычная анкета одного из курсов; нет — нет |
