<!-- dmg-core docs gen — не править -->

# Закончить анкету курса

Вид: UC (`useCase`) · id: `open-school/wish/finishCourseQuestionnaire` · открыт человеку

Заканчивает анкету в polis и подтверждает ждущее её желание. Обязательный вопрос не отвечен — отказ, ничего не записано. Повтор безвреден.

Код: `platform/domain/src/wish/wish/uc/finish-course-questionnaire.uc.ts`, `backend/wish/src/wish/uc/finish-course-questionnaire.uc.ts`

## Связи

- → Вызывает UC: [Закончить ответ](../questionnaires/finishAnswer.md) (внешний модуль), [Мой ответ в круге](../questionnaires/getMyAnswer.md) (внешний модуль)
- → Публикует: [Желание подтверждено](events.md#wish/confirmed)
- → Отказывает ошибкой: [Об этом не спрашивали](../questionnaires/errors.md#answer/ANSWER_NOT_ASKED) (внешний модуль), [Ответ не полон](../questionnaires/errors.md#answer/ANSWER_NOT_WHOLE) (внешний модуль), [Круг закрыт](../questionnaires/errors.md#round/ROUND_CLOSED) (внешний модуль)
- → Работает с агрегатом: [Желание](wish.md)
- ← Вызывает UC: [✅ Готово](../../openSchoolUi/questionnaire/questionnaire.md#complete)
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
