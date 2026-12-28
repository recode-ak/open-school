<!-- dmg-core docs gen — не править -->

# Прервать анкету

Вид: UC (`useCase`) · id: `open-school/questionnaire/abandon` · открыт человеку

Прерывает приглашённую или заполняемую анкету с причиной by_user; повтор на прерванной — без события. Дело в polis закрывается до этого: он молчит — анкета не прервана.

Код: `platform/domain/src/questionnaire/questionnaire/uc/abandon.uc.ts`, `backend/questionnaire/src/questionnaire/uc/abandon.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль)
- → Публикует: [Анкета прервана](events.md#questionnaire/abandoned)
- → Отказывает ошибкой: [Анкета не активна](errors.md#questionnaire/QUESTIONNAIRE_NOT_ACTIVE), [Анкета не найдена](errors.md#questionnaire/QUESTIONNAIRE_NOT_FOUND)
- → Работает с агрегатом: [Анкета](questionnaire.md)
- ← Вызывает UC: [⏹ Прервать анкету](../../openSchoolUi/questionnaire/questionnaire.md#abandon), [🙅 Я передумал](../../openSchoolUi/questionnaire/questionnaire.md#reconsider), [⏹ Прервать анкету](../../openSchoolUi/questionnaire/index.md#questionnaireTask/abandon)
- ← Выполняет: [Отвечает на вопросы](../survey/index.md#answering)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canAccess` — Респондент или модератор: `isRespondent` — Респондент анкеты или `isModerator` — Модератор; отказ: «Нет доступа к анкете»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `questionnaireId` | string (uuid) | да | Анкета |

### `output`

_Полей нет._
