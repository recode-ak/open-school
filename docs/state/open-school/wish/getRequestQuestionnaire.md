<!-- dmg-core docs gen — не править -->

# Анкета подавшего заявку

Вид: UC (`useCase`) · id: `open-school/wish/getRequestQuestionnaire` · открыт человеку

Ответы анкеты курса человека, который просится в идущий поток: курс — из желаний человека, включающий модуль потока, анкета — последняя завершённая. Читает ментор потока, пока заявка ждёт решения.

Код: `platform/domain/src/wish/wish/uc/get-request-questionnaire.uc.ts`, `backend/wish/src/wish/uc/get-request-questionnaire.uc.ts`

## Связи

- → Вызывает UC: [Курсы, включающие модуль](../course/getCoursesIncludingModule.md), [Ответы анкеты курса](../questionnaire/getCourseAnswers.md), [Поток](../stream/getStream.md), [Запись студента](../stream/getStudent.md)
- → Работает с агрегатом: [Желание](wish.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Заявка в идущий поток](../../openSchoolUi/streams/index.md#enrollmentRequestTask), [📝 Анкета](../../openSchoolUi/streams/requestQuestionnaire.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: `isRequestMentor` — Ментор потока заявки, пока она ждёт; отказ: «Анкету подавшего видит ментор потока, пока заявка ждёт решения.»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `studentId` | string (uuid) | да | Идентификатор записи-заявки |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userId` | string (uuid) | да | Идентификатор подавшего заявку |
| `questionnaire` | object (поля — в Def, отпечаток 7641) | нет | Анкета курса подавшего; не заполнял — нет |
