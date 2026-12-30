<!-- dmg-core docs gen — не править -->

# Продолжим анкету

Вид: Уведомление (`notification`) · id: `openSchoolUi/questionnaire/questionnaireContinue`

Желающий начал анкету и перестал отвечать: напоминание через сутки и через неделю молчания — ответы сохранены, приглашение на набор только после анкеты.

Код: `platform/ui/src/questionnaire/fill-questionnaire/questionnaire-continue.notification.ts`, `frontend/questionnaire/logic/src/fill-questionnaire/questionnaire-continue.ncode.ts`, `frontend/questionnaire/chat/src/fill-questionnaire/questionnaire-continue.view.ts`

## Получатели

из payload события, поля `userId`

## Связи

- → Ведёт на экран: [Анкета](questionnaire.md)
- → Уведомляется событием: [Пора напомнить об анкете](../../open-school/wish/events.md#wish/reminded)
- → Читает UC: [Курс](../../open-school/course/getCourse.md), [Мой ответ в круге](../../open-school/questionnaires/getMyAnswer.md) (внешний модуль)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: course, ready, noCourse

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `remaining` | integer | да | Сколько вопросов осталось, на которые ещё нет ответа |
| `course` | string | нет | Название курса анкеты; нет — его не прочитали |

### `linkLabels`

```json
{"openSchoolUi/questionnaire/questionnaire":"▶️ Продолжить анкету"}
```
