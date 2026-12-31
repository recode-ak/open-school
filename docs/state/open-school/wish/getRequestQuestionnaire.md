<!-- dmg-core docs gen — не править -->

# Анкета подавшего заявку

Вид: UC (`useCase`) · id: `open-school/wish/getRequestQuestionnaire` · открыт человеку

Ответы анкеты курса человека, который просился в поток: курс — из желаний человека, включающий модуль потока, анкета — последняя законченная. Читают сам подавший и организатор школы, а ментор потока — пока заявка ждёт решения.

Код: `platform/domain/src/wish/wish/uc/get-request-questionnaire.uc.ts`, `backend/wish/src/wish/uc/get-request-questionnaire.uc.ts`

## Связи

- → Вызывает UC: [Курсы, включающие модуль](../course/getCoursesIncludingModule.md), [Сказанное о людях](../questionnaires/listPersonAnswers.md) (внешний модуль), [Поток](../stream/getStream.md), [Запись студента](../stream/getStudent.md)
- → Отказывает ошибкой: [Студент не найден](../stream/errors.md#student/STUDENT_NOT_FOUND)
- → Работает с агрегатом: [Желание](wish.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Заявка в идущий поток](../../openSchoolUi/streams/index.md#enrollmentRequestTask), [📝 Анкета](../../openSchoolUi/streams/requestQuestionnaire.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: `canReadRequestQuestionnaire` — Сам подавший, организатор школы или ментор потока, пока заявка ждёт: `isSchoolOrganizer` — Организатор школы или `isRequestMentor` — Ментор потока заявки, пока она ждёт или `isApplicant` — Сам подавший заявку; отказ: «Анкету читают тот, кто её заполнил, организаторы школы и ментор потока, пока заявка ждёт решения.»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `studentId` | string (uuid) | да | Идентификатор записи-заявки |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userId` | string (uuid) | да | Идентификатор подавшего заявку |
| `questionnaire` | object (поля — в Def, отпечаток b904) | нет | Анкета курса подавшего; нет — не заполнял |
