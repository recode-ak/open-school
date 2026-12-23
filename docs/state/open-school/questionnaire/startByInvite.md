<!-- dmg-core docs gen — не править -->

# Запустить анкету по приглашению

Вид: UC (`useCase`) · id: `open-school/questionnaire/startByInvite` · открыт человеку

Запускает приглашённую анкету; вопрос читается через getRespondentView. События не публикует: started — только при создании.

Код: `platform/domain/src/questionnaire/questionnaire/uc/start-by-invite.uc.ts`, `backend/questionnaire/src/questionnaire/uc/start-by-invite.uc.ts`

## Связи

- → Отказывает ошибкой: [Анкета не найдена](errors.md#questionnaire/QUESTIONNAIRE_NOT_FOUND), [Анкета не в статусе invited, невозможно запустить или отказаться](errors.md#questionnaire/QUESTIONNAIRE_NOT_INVITED)
- → Работает с агрегатом: [Анкета](questionnaire.md)
- ← Вызывает UC: [▶️ Начать](../../openSchoolUi/questionnaire/questionnaire.md#accept)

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
