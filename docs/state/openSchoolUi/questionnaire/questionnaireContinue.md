<!-- dmg-core docs gen — не править -->

# Продолжим анкету

Вид: Уведомление (`notification`) · id: `openSchoolUi/questionnaire/questionnaireContinue`

Респондент начал анкету и перестал отвечать: напоминание через сутки и через неделю простоя — ответы сохранены, приглашение на набор только после анкеты.

Код: `platform/ui/src/questionnaire/fill-questionnaire/questionnaire-continue.notification.ts`, `frontend/questionnaire/logic/src/fill-questionnaire/questionnaire-continue.ncode.ts`, `frontend/questionnaire/chat/src/fill-questionnaire/questionnaire-continue.view.ts`

## Получатели

из payload события, поля `respondentId`

## Связи

- → Ведёт на экран: [Анкета](questionnaire.md)
- → Уведомляется событием: [Приглашение продолжить анкету](../../open-school/questionnaire/events.md#questionnaire/continueInvite)
- → Читает UC: [Курс](../../open-school/course/getCourse.md), [Получить анкету для респондента](../../open-school/questionnaire/getRespondentView.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: course, noCourse

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `remaining` | integer | да | Сколько вопросов осталось, считая текущий |
| `course` | string | нет | Название курса владельца анкеты; нет — анкета без курса |

### `linkLabels`

```json
{"openSchoolUi/questionnaire/questionnaire":"▶️ Продолжить анкету"}
```
