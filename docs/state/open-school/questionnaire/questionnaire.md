<!-- dmg-core docs gen — не править -->

# Анкета

Вид: Агрегат (`aggregate`) · id: `open-school/questionnaire/questionnaire`

Анкета респондента: приглашение, заполнение вопросов, завершение или прерывание.

Код: `platform/domain/src/questionnaire/questionnaire/questionnaire.ar.ts`

## Связи

- ← Работает с агрегатом: [Прервать анкету](abandon.md), [Ответить на вопрос анкеты](answer.md), [Отказаться от приглашения на анкету](declineInvite.md), [Ответы анкеты курса](getCourseAnswers.md), [Получить анкету](getQuestionnaire.md), [Получить анкеты пользователя](getQuestionnairesByUser.md), [Получить анкету для респондента](getRespondentView.md), [Вернуться к предыдущему вопросу анкеты](goBack.md), [Оставить прежний ответ](keepAnswer.md), [Напоминания о незавершённых анкетах](index.md#remindIdleQuestionnaires), [Пригласить на likert-анкету](sendLikertInvite.md), [Пропустить уточнение к ответу](skipClarification.md), [Запустить анкету по приглашению](startByInvite.md), [Запустить анкету](startQuestionnaire.md), [Сверить задачи «Завершить анкету»](index.md#syncQuestionnaireTasks)

## Состав

| Вид | Узлов |
|---|---|
| [Событие](events.md) | 5 |
| [Ошибка](errors.md) | 9 |

## Свойства

### `state`

Вариант 1:

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |  |
| `createdAt` | integer | да | Время создания |  |
| `updatedAt` | integer | да | Время изменения |  |
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |  |
| `respondentId` | string (uuid) | да | Идентификатор респондента |  |
| `status` | "invited" \| "in_progress" \| "completed" \| "abandoned" | да | Статус анкеты |  |
| `currentQuestionCode` | string \| null | да | Код текущего вопроса; null — вопроса нет (приглашение или завершение) |  |
| `answers` | object \| object[] (поля — в Def, отпечаток 45ef) | да | Полученные ответы | внутри: чувствительное |
| `ownerInfo` | object | да | Данные владельца анкеты; известный ключ — `courseId` (выборка анкет по курсу, курс задачи «Завершить анкету», чтение ответов анкеты курса), прочее модуль не толкует и передаёт как есть |  |
| `awaitingClarification` | true | нет | Ждётся уточнение к выбранному варианту текущего вопроса; ключа нет — шага нет |  |
| `completedAt` | integer \| null | да | Когда анкета завершена; null — не завершена |  |
| `abandonReason` | "by_user" \| "timeout" | нет | Причина прерывания анкеты |  |
| `kind` | "standard" | да | Вид анкеты: обычная |  |
| `questionPool` | object (поля — в Def, отпечаток 2ce6) | да | Пул вопросов обычной анкеты |  |

Служебные поля (нужны приложению, предмет не описывают):

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `continueInvitedAt` | integer | нет | Когда отправлено первое напоминание продолжить анкету (сутки простоя) |  |
| `continueReinvitedAt` | integer | нет | Когда отправлено второе напоминание продолжить анкету (неделя простоя) |  |

Вариант 2:

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |  |
| `createdAt` | integer | да | Время создания |  |
| `updatedAt` | integer | да | Время изменения |  |
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |  |
| `respondentId` | string (uuid) | да | Идентификатор респондента |  |
| `status` | "invited" \| "in_progress" \| "completed" \| "abandoned" | да | Статус анкеты |  |
| `currentQuestionCode` | string \| null | да | Код текущего вопроса; null — вопроса нет (приглашение или завершение) |  |
| `answers` | object \| object[] (поля — в Def, отпечаток 45ef) | да | Полученные ответы | внутри: чувствительное |
| `ownerInfo` | object | да | Данные владельца анкеты; известный ключ — `courseId` (выборка анкет по курсу, курс задачи «Завершить анкету», чтение ответов анкеты курса), прочее модуль не толкует и передаёт как есть |  |
| `awaitingClarification` | true | нет | Ждётся уточнение к выбранному варианту текущего вопроса; ключа нет — шага нет |  |
| `completedAt` | integer \| null | да | Когда анкета завершена; null — не завершена |  |
| `abandonReason` | "by_user" \| "timeout" | нет | Причина прерывания анкеты |  |
| `kind` | "likert" | да | Вид анкеты: likert |  |
| `questionPool` | object (поля — в Def, отпечаток 28a6) | да | Пул likert-вопросов |  |

Служебные поля (нужны приложению, предмет не описывают):

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `continueInvitedAt` | integer | нет | Когда отправлено первое напоминание продолжить анкету (сутки простоя) |  |
| `continueReinvitedAt` | integer | нет | Когда отправлено второе напоминание продолжить анкету (неделя простоя) |  |

### `statuses`

```json
{"invited":{"label":"Приглашена"},"in_progress":{"label":"Заполняется"},"completed":{"label":"Завершена"},"abandoned":{"label":"Прервана"}}
```

### `transitions`

```json
{"start":{"from":["invited"],"to":"in_progress","rejects":{"in_progress":"QUESTIONNAIRE_NOT_INVITED","completed":"QUESTIONNAIRE_NOT_INVITED","abandoned":"QUESTIONNAIRE_NOT_INVITED"}},"decline":{"from":["invited"],"to":"abandoned","rejects":{"in_progress":"QUESTIONNAIRE_NOT_INVITED","completed":"QUESTIONNAIRE_NOT_INVITED","abandoned":"QUESTIONNAIRE_NOT_INVITED"}},"abandon":{"from":["invited","in_progress"],"to":"abandoned","rejects":{"completed":"QUESTIONNAIRE_NOT_ACTIVE","abandoned":"QUESTIONNAIRE_NOT_ACTIVE"}},"complete":{"from":["in_progress"],"to":"completed","rejects":{"invited":"QUESTIONNAIRE_NOT_IN_PROGRESS","completed":"QUESTIONNAIRE_NOT_IN_PROGRESS","abandoned":"QUESTIONNAIRE_NOT_IN_PROGRESS"}}}
```
