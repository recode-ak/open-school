<!-- dmg-core docs gen — не править -->

# Отказаться от приглашения на анкету

Вид: UC (`useCase`) · id: `open-school/questionnaire/declineInvite` · открыт человеку

Прерывает приглашённую анкету с причиной by_user и публикует abandoned с reason declined.

Код: `platform/domain/src/questionnaire/questionnaire/uc/decline-invite.uc.ts`, `backend/questionnaire/src/questionnaire/uc/decline-invite.uc.ts`

## Связи

- → Публикует: [Анкета прервана](events.md#questionnaire/abandoned)
- → Отказывает ошибкой: [Анкета не найдена](errors.md#questionnaire/QUESTIONNAIRE_NOT_FOUND), [Анкета не в статусе invited, невозможно запустить или отказаться](errors.md#questionnaire/QUESTIONNAIRE_NOT_INVITED)
- → Работает с агрегатом: [Анкета](questionnaire.md)
- ← Вызывает UC: [⏭️ Пропустить](../../openSchoolUi/questionnaire/questionnaire.md#decline)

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
