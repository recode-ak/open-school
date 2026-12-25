<!-- dmg-core docs gen — не править -->

# Получить анкету для респондента

Вид: UC (`useCase`) · id: `open-school/questionnaire/getRespondentView` · открыт человеку

Возвращает то, что видит респондент: приглашение, текущий вопрос с прогрессом, его прежним ответом и признаками уточнения и возврата, или завершение. Ответов на другие вопросы и данных владельца нет.

Код: `platform/domain/src/questionnaire/questionnaire/uc/get-respondent-view.uc.ts`, `backend/questionnaire/src/questionnaire/uc/get-respondent-view.uc.ts`

## Связи

- → Отказывает ошибкой: [Анкета не найдена](errors.md#questionnaire/QUESTIONNAIRE_NOT_FOUND)
- → Работает с агрегатом: [Анкета](questionnaire.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Желание пройти курс](../../openSchoolUi/courses/courseWish.md), [Анкета](../../openSchoolUi/questionnaire/questionnaire.md), [Продолжим анкету](../../openSchoolUi/questionnaire/questionnaireContinue.md), [Начатая анкета](../../openSchoolUi/questionnaire/index.md#questionnaireTask)

## Свойства

- `type`: query
- `callers`: user
- `policy`: `canAccess` — Респондент или модератор: `isRespondent` — Респондент анкеты или `isModerator` — Модератор; отказ: «Нет доступа к анкете»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `questionnaireId` | string (uuid) | да | Анкета |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `questionnaireId` | string (uuid) | да | Идентификатор анкеты |
| `kind` | "standard" \| "likert" | да | Вид анкеты: обычная или likert |
| `status` | "invited" \| "in_progress" \| "completed" \| "abandoned" | да | Статус анкеты |
| `inviteText` | string | нет | Текст приглашения к анкете |
| `whyText` | string | нет | Зачем анкета — пояснение респонденту |
| `completionText` | string | нет | Текст после завершения; только у завершённой анкеты |
| `question` | object (поля — в Def, отпечаток e0ef) | нет | Текущий вопрос; только у анкеты в работе |
