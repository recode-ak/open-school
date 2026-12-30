<!-- dmg-core docs gen — не править -->

# Прервать анкету курса

Вид: UC (`useCase`) · id: `open-school/wish/abandonCourseQuestionnaire` · открыт человеку

Закрывает круг анкеты в polis и снимает ждущее её желание. Анкета уже закончена — отказ. Повтор на прерванной безвреден.

Код: `platform/domain/src/wish/wish/uc/abandon-course-questionnaire.uc.ts`, `backend/wish/src/wish/uc/abandon-course-questionnaire.uc.ts`

## Связи

- → Вызывает UC: [Закрыть круг](../questionnaires/closeRound.md) (внешний модуль), [Мой ответ в круге](../questionnaires/getMyAnswer.md) (внешний модуль)
- → Отказывает ошибкой: [Об этом не спрашивали](../questionnaires/errors.md#answer/ANSWER_NOT_ASKED) (внешний модуль), [Круга нет](../questionnaires/errors.md#round/ROUND_NOT_FOUND) (внешний модуль), [Бросить можно только ожидающее анкету желание](errors.md#wish/WISH_NOT_ABANDONABLE)
- → Работает с агрегатом: [Желание](wish.md)
- ← Вызывает UC: [⏹ Прервать анкету](../../openSchoolUi/questionnaire/index.md#courseQuestionnaireTask/abandon), [⏹ Прервать анкету](../../openSchoolUi/questionnaire/questionnaire.md#abandon), [🙅 Я передумал](../../openSchoolUi/questionnaire/questionnaire.md#reconsider), [⏹ Прервать анкету](../../openSchoolUi/questionnaire/index.md#questionnaireTask/abandon)
- ← Выполняет: [Отвечает на вопросы](../survey/index.md#answering)

## Свойства

- `type`: command
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `questionnaireId` | string (uuid) | да | Идентификатор анкеты |

### `output`

_Полей нет._
