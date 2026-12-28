<!-- dmg-core docs gen — не править -->

# Анкеты

Карта графа: что есть и кто с кем связан. Логики внутри узлов (ветвления, порядок проверок), значений (сроки, лимиты), текстов интерфейса, вызовов вне графа (скрипты) и тестов здесь нет — они в коде, путь — строка «Код:».

Вид: Модуль (`module`) · id: `open-school/questionnaire`

Анкеты респондентов: запуск, заполнение, завершение.

Код: `platform/domain/src/questionnaire/questionnaire.module.ts`, `backend/questionnaire/src/questionnaire.module.ts`

## Связи

- → Зависит от: [Участник Open School](../member/index.md), [Полис (open-polis)](../polis/index.md) (внешний модуль), [Проекты (open-polis)](../projects/index.md) (внешний модуль)
- ← Зависит от: [Желания](../wish/index.md)

## Состав

| Вид | Узлов |
|---|---|
| Агрегат | 1 |
| UC | 13 |
| Задание | 2 |
| [Событие](events.md) | 5 |
| [Ошибка](errors.md) | 9 |

## Агрегат

| Узел | Описание | Свойства |
|---|---|---|
| [Анкета](questionnaire.md) `questionnaire` | Анкета респондента: приглашение, заполнение вопросов, завершение или прерывание. |  |

## UC

| Узел | Описание | Свойства |
|---|---|---|
| [Прервать анкету](abandon.md) `abandon` | Прерывает приглашённую или заполняемую анкету с причиной by_user; повтор на прерванной — без события. Дело в polis закрывается до этого: он молчит — анкета не прервана. | type: command; callers: user |
| [Ответить на вопрос анкеты](answer.md) `answer` | Записывает ответ на текущий вопрос, заменяя прежний ответ этого вопроса; ответы вопросов, выпавших из маршрута, снимаются. Вариант, требующий уточнения, включает шаг уточнения: на шаге ответ строкой — уточнение к выбору. В конце маршрута завершает анкету событием completed, а перед тем закрывает дело в polis: он молчит — последний ответ не принят, прежние целы. Чужие ответы писать нельзя, модератору тоже. | type: command; callers: user |
| [Отказаться от приглашения на анкету](declineInvite.md) `declineInvite` | Прерывает приглашённую анкету с причиной by_user и публикует abandoned с reason declined. | type: command; callers: user |
| [Ответы анкеты курса](getCourseAnswers.md) `getCourseAnswers` | Ответы человека по вопросам последней завершённой анкеты одного из курсов — для модуля-владельца, который сам решил право читающего. | type: query; callers: system |
| [Получить анкету](getQuestionnaire.md) `getQuestionnaire` | Возвращает анкету с ответами и состоянием. Читает респондент или модератор. | type: query; callers: user |
| [Получить анкеты пользователя](getQuestionnairesByUser.md) `getQuestionnairesByUser` | Возвращает анкеты респондента. Свой список читает сам пользователь, чужой — модератор. Необязательные фильтры: статус, вид, курс. | type: query; callers: user |
| [Получить анкету для респондента](getRespondentView.md) `getRespondentView` | Возвращает то, что видит респондент: приглашение, текущий вопрос с прогрессом, его прежним ответом и признаками уточнения и возврата, или завершение. Ответов на другие вопросы и данных владельца нет. | type: query; callers: user |
| [Вернуться к предыдущему вопросу анкеты](goBack.md) `goBack` | Делает текущим предыдущий вопрос маршрута; ответы не меняются, ожидаемое уточнение сбрасывается. Чужую анкету трогать нельзя, модератору тоже. | type: command; callers: user |
| [Оставить прежний ответ](keepAnswer.md) `keepAnswer` | Оставляет запись ответа как есть и переходит к следующему вопросу; в конце маршрута завершает анкету событием completed, если polis закрыл дело. Чужую анкету трогать нельзя, модератору тоже. | type: command; callers: user |
| [Пригласить на likert-анкету](sendLikertInvite.md) `sendLikertInvite` | Создаёт likert-анкету в статусе invited и публикует invited. Респондент принимает приглашение или отказывается. | type: command; callers: system |
| [Пропустить уточнение к ответу](skipClarification.md) `skipClarification` | Снимает шаг уточнения без текста и переходит к следующему вопросу; на последнем завершает анкету событием completed, если polis закрыл дело. Чужую анкету трогать нельзя, модератору тоже. | type: command; callers: user |
| [Запустить анкету по приглашению](startByInvite.md) `startByInvite` | Запускает приглашённую анкету; вопрос читается через getRespondentView. События не публикует: started — только при создании. | type: command; callers: user |
| [Запустить анкету](startQuestionnaire.md) `startQuestionnaire` | Создаёт обычную анкету сразу в работе, публикует started и возвращает её идентификатор. Дело «Закончить анкету» сначала открывается в polis: он молчит — анкета не начата. Вызывается владельцем анкеты (wish) за респондента. | type: command; callers: system |

## Задание

| Узел | Описание | Свойства | Связи | Код |
|---|---|---|---|---|
| <a id="remindIdleQuestionnaires"></a>Напоминания о незавершённых анкетах `open-school/questionnaire/remindIdleQuestionnaires` | Раз в 5 минут обходит обычные анкеты в работе без ответа: через сутки и через неделю простоя приглашает продолжить. Анкету не закрывает. |  | → Публикует: [Приглашение продолжить анкету](events.md#questionnaire/continueInvite)<br>→ Работает с агрегатом: [Анкета](questionnaire.md)<br>← Выполняет: [Отвечает на вопросы](../survey/index.md#answering) | `platform/domain/src/questionnaire/questionnaire/job/remind-idle-questionnaires.job.ts`, `backend/questionnaire/src/questionnaire/job/remind-idle-questionnaires.job.ts` |
| <a id="syncQuestionnaireTasks"></a>Сверить задачи «Завершить анкету» `open-school/questionnaire/syncQuestionnaireTasks` | Раз в час приводит задачи «Завершить анкету» в polis к начатым анкетам: заводит недостающую, закрывает задачи анкет, которые уже завершены или прерваны. Людям об этом не сообщает. |  | → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль), [Открытые задачи приложения](../projects/listAppTasks.md) (внешний модуль), [Сверить задачи приложения](../projects/syncAppTasks.md) (внешний модуль)<br>→ Работает с агрегатом: [Анкета](questionnaire.md) | `platform/domain/src/questionnaire/questionnaire/job/sync-questionnaire-tasks.job.ts`, `backend/questionnaire/src/questionnaire/job/sync-questionnaire-tasks.job.ts` |
