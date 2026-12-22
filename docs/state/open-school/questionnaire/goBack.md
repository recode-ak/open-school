<!-- dmg-core docs gen — не править -->

# Вернуться к предыдущему вопросу анкеты

Вид: UC (`useCase`) · id: `open-school/questionnaire/goBack` · открыт человеку

Делает текущим предыдущий вопрос маршрута; ответы не меняются, ожидаемое уточнение сбрасывается. Чужую анкету трогать нельзя, администратору тоже.

Код: `platform/domain/src/questionnaire/questionnaire/uc/go-back.uc.ts`, `backend/questionnaire/src/questionnaire/uc/go-back.uc.ts`

## Связи

- → Отказывает ошибкой: [Анкета не найдена](errors.md#questionnaire/QUESTIONNAIRE_NOT_FOUND), [Анкета уже завершена](errors.md#questionnaire/QUESTIONNAIRE_NOT_IN_PROGRESS), [Предыдущего вопроса нет](errors.md#questionnaire/QUESTIONNAIRE_NO_PREVIOUS_QUESTION), [Вопрос не текущий](errors.md#questionnaire/QUESTIONNAIRE_QUESTION_NOT_CURRENT)
- → Работает с агрегатом: [Анкета](questionnaire.md)
- ← Вызывает UC: [◀️ Пред.](../../openSchoolUi/questionnaire/questionnaire.md#prev)
- ← Выполняет: [Отвечает на вопросы](../survey/index.md#answering)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `isRespondent` — Респондент анкеты; отказ: «Нет доступа к анкете»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `questionnaireId` | string (uuid) | да | Анкета |
| `questionCode` | string | да | Код текущего вопроса; с другим кодом вызов отклоняется |

### `output`

_Полей нет._
