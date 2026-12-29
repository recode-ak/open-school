<!-- dmg-core docs gen — не править -->

# Пропустить уточнение к ответу

Вид: UC (`useCase`) · id: `open-school/questionnaire/skipClarification` · открыт человеку

Снимает шаг уточнения без текста и переходит к следующему вопросу; на последнем завершает анкету событием completed, если polis закрыл дело. Чужую анкету трогать нельзя, модератору тоже.

Код: `platform/domain/src/questionnaire/questionnaire/uc/skip-clarification.uc.ts`, `backend/questionnaire/src/questionnaire/uc/skip-clarification.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль)
- → Публикует: [Анкета завершена](events.md#questionnaire/completed)
- → Отказывает ошибкой: [Уточнение не ожидается](errors.md#questionnaire/QUESTIONNAIRE_CLARIFICATION_NOT_PENDING), [Анкета не найдена](errors.md#questionnaire/QUESTIONNAIRE_NOT_FOUND), [Анкета уже завершена](errors.md#questionnaire/QUESTIONNAIRE_NOT_IN_PROGRESS), [Вопрос не текущий](errors.md#questionnaire/QUESTIONNAIRE_QUESTION_NOT_CURRENT)
- → Работает с агрегатом: [Анкета](questionnaire.md)
- ← Вызывает UC: [⏭️ Пропустить](../../openSchoolUi/questionnaire/questionnaire.md#skip)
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
