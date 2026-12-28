<!-- dmg-core docs gen — не править -->

# Ответить на вопрос анкеты

Вид: UC (`useCase`) · id: `open-school/questionnaire/answer` · открыт человеку

Записывает ответ на текущий вопрос, заменяя прежний ответ этого вопроса; ответы вопросов, выпавших из маршрута, снимаются. Вариант, требующий уточнения, включает шаг уточнения: на шаге ответ строкой — уточнение к выбору. В конце маршрута завершает анкету событием completed, а перед тем закрывает дело в polis: он молчит — последний ответ не принят, прежние целы. Чужие ответы писать нельзя, модератору тоже.

Код: `platform/domain/src/questionnaire/questionnaire/uc/answer.uc.ts`, `backend/questionnaire/src/questionnaire/uc/answer.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль)
- → Публикует: [Анкета завершена](events.md#questionnaire/completed)
- → Отказывает ошибкой: [Ответ не подходит к вопросу](errors.md#questionnaire/QUESTIONNAIRE_INVALID_ANSWER), [Анкета не найдена](errors.md#questionnaire/QUESTIONNAIRE_NOT_FOUND), [Анкета уже завершена](errors.md#questionnaire/QUESTIONNAIRE_NOT_IN_PROGRESS), [Вопрос не текущий](errors.md#questionnaire/QUESTIONNAIRE_QUESTION_NOT_CURRENT)
- → Работает с агрегатом: [Анкета](questionnaire.md)
- ← Вызывает UC: [След. ▶️](../../openSchoolUi/questionnaire/questionnaire.md#next), [Выбрать ответ](../../openSchoolUi/questionnaire/questionnaire.md#pick), [✍️ Ответить](../../openSchoolUi/questionnaire/questionnaire.md#write)
- ← Выполняет: [Отвечает на вопросы](../survey/index.md#answering)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `isRespondent` — Респондент анкеты; отказ: «Нет доступа к анкете»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `questionnaireId` | string (uuid) | да | Анкета |
| `questionCode` | string | да | Код вопроса, на который отвечают: должен быть текущим |
| `answer` | string \| string[] | да | Код варианта, массив кодов (несколько) или текст; на шаге уточнения — текст уточнения |

### `output`

_Полей нет._
