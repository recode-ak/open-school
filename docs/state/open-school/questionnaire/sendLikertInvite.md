<!-- dmg-core docs gen — не править -->

# Пригласить на likert-анкету

Вид: UC (`useCase`) · id: `open-school/questionnaire/sendLikertInvite`

Создаёт likert-анкету в статусе invited и публикует invited. Респондент принимает приглашение или отказывается.

Код: `platform/domain/src/questionnaire/questionnaire/uc/send-likert-invite.uc.ts`, `backend/questionnaire/src/questionnaire/uc/send-likert-invite.uc.ts`

## Связи

- → Публикует: [Респондент приглашён пройти анкету](events.md#questionnaire/invited)
- → Работает с агрегатом: [Анкета](questionnaire.md)

## Свойства

- `type`: command
- `callers`: system
- `policy`: `hasRespondent` — Человек-респондент; отказ: «Анкету можно запустить только за человека-респондента.»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `pool` | object (поля — в Def, отпечаток 28a6) | да | Пул likert-вопросов анкеты |
| `ownerInfo` | object | да | Данные владельца анкеты; известный ключ — `courseId` (выборка анкет по курсу, курс задачи «Завершить анкету»), прочее модуль не толкует и передаёт как есть |

### `output`

_Полей нет._
