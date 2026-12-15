<!-- dmg-core docs gen — не править -->

# Анкета подавшего заявку

Вид: Сторис (`story`) · id: `openSchoolUi/streams/viewRequestQuestionnaire`

Ментор потока читает ответы анкеты курса человека, который просится в идущий поток: только чтение, пока заявка ждёт решения.

Код: `platform/ui/src/streams/view-request-questionnaire/view-request-questionnaire.story.ts`

## Вход

- Старт: [📝 Анкета](requestQuestionnaire.md)
- Вариант [📝 Анкета](index.md#enrollmentRequestTask/questionnaire) на экране [📋 Мои задачи](../tasks/myTasks.md) → [📝 Анкета](requestQuestionnaire.md)

## Связи

- → Включает: [📝 Анкета](requestQuestionnaire.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `hint`: Прочитай ответы анкеты, прежде чем решать заявку
- `callers`: user
- `goal`: чтобы решить заявку в поток, зная, чего человек ждёт от курса
