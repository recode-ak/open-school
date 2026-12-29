<!-- dmg-core docs gen — не править -->

# Оставить прежний ответ

Вид: UC (`useCase`) · id: `open-school/questionnaire/keepAnswer` · открыт человеку

Оставляет запись ответа как есть и переходит к следующему вопросу; в конце маршрута завершает анкету событием completed, если polis закрыл дело. Чужую анкету трогать нельзя, модератору тоже.

Код: `platform/domain/src/questionnaire/questionnaire/uc/keep-answer.uc.ts`, `backend/questionnaire/src/questionnaire/uc/keep-answer.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль)
- → Публикует: [Анкета завершена](events.md#questionnaire/completed)
- → Отказывает ошибкой: [Анкета не найдена](errors.md#questionnaire/QUESTIONNAIRE_NOT_FOUND), [Анкета уже завершена](errors.md#questionnaire/QUESTIONNAIRE_NOT_IN_PROGRESS), [Нет ответа, который можно оставить](errors.md#questionnaire/QUESTIONNAIRE_NO_ANSWER_TO_KEEP), [Вопрос не текущий](errors.md#questionnaire/QUESTIONNAIRE_QUESTION_NOT_CURRENT)
- → Работает с агрегатом: [Анкета](questionnaire.md)
- ← Вызывает UC: [След. ▶️](../../openSchoolUi/questionnaire/questionnaire.md#keep)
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
