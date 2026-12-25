<!-- dmg-core docs gen — не править -->

# Анкета

Вид: Экран (`screen`) · id: `openSchoolUi/questionnaire/questionnaire`

Анкета респондента: приглашение, вопросы по одному, итог и закрытая анкета.

Код: `platform/ui/src/questionnaire/fill-questionnaire/questionnaire.screen.ts`, `frontend/questionnaire/logic/src/fill-questionnaire/questionnaire.scode.ts`, `frontend/questionnaire/chat/src/fill-questionnaire/questionnaire.view.ts`

## Связи

- → Перехватывает ошибку: [Уточнение не ожидается](../../open-school/questionnaire/errors.md#questionnaire/QUESTIONNAIRE_CLARIFICATION_NOT_PENDING), [Ответ не подходит к вопросу](../../open-school/questionnaire/errors.md#questionnaire/QUESTIONNAIRE_INVALID_ANSWER) (field: text), [Анкета не активна](../../open-school/questionnaire/errors.md#questionnaire/QUESTIONNAIRE_NOT_ACTIVE), [Анкета не в статусе invited, невозможно запустить или отказаться](../../open-school/questionnaire/errors.md#questionnaire/QUESTIONNAIRE_NOT_INVITED), [Анкета уже завершена](../../open-school/questionnaire/errors.md#questionnaire/QUESTIONNAIRE_NOT_IN_PROGRESS), [Нет ответа, который можно оставить](../../open-school/questionnaire/errors.md#questionnaire/QUESTIONNAIRE_NO_ANSWER_TO_KEEP), [Предыдущего вопроса нет](../../open-school/questionnaire/errors.md#questionnaire/QUESTIONNAIRE_NO_PREVIOUS_QUESTION), [Вопрос не текущий](../../open-school/questionnaire/errors.md#questionnaire/QUESTIONNAIRE_QUESTION_NOT_CURRENT)
- → Читает UC: [Получить анкету для респондента](../../open-school/questionnaire/getRespondentView.md)
- ← Включает: [Заполнение анкеты](fillQuestionnaire.md)
- ← Ведёт на экран: [🎓 Хочу пройти курс](../courses/courseCard.md#want), [▶️ Продолжить анкету](../courses/courseWish.md#questionnaire), [🎓 Хочу пройти курс](../courses/courseWish.md#want), [▶️ Начать анкету](questionnaire.md#begin), [Отметить вариант](questionnaire.md#mark), [▶️ Продолжить анкету](index.md#questionnaireTask/continue)
- ← Ведёт на экран: [Продолжим анкету](questionnaireContinue.md), [Приглашение на анкету](questionnaireInvited.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 14 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="abandon"></a>⏹ Прервать анкету `openSchoolUi/questionnaire/questionnaire/abandon` | Прерывает анкету: желание пройти курс не будет записано. | hint: Прервать анкету: желание не будет записано; confirm: Прервать анкету?; confirmDescription: Желание пройти курс не будет записано. «Нет» — ответы останутся, продолжишь с того же места.; back: true | → Вызывает UC: [Прервать анкету](../../open-school/questionnaire/abandon.md) |
| <a id="accept"></a>▶️ Начать `openSchoolUi/questionnaire/questionnaire/accept` | Принимает приглашение и открывает первый вопрос. | hint: Принять приглашение и открыть первый вопрос | → Вызывает UC: [Запустить анкету по приглашению](../../open-school/questionnaire/startByInvite.md) |
| <a id="begin"></a>▶️ Начать анкету `openSchoolUi/questionnaire/questionnaire/begin` | Открывает первый вопрос анкеты вместо приглашения. | hint: Открыть первый вопрос | → Ведёт на экран: [Анкета](questionnaire.md) |
| <a id="decline"></a>⏭️ Пропустить `openSchoolUi/questionnaire/questionnaire/decline` | Отказывается от приглашения: анкета закрывается. | hint: Отказаться от приглашения; confirm: Пропустить анкету?; confirmDescription: Анкета закроется. | → Вызывает UC: [Отказаться от приглашения на анкету](../../open-school/questionnaire/declineInvite.md) |
| <a id="finish"></a>🎓 К курсу `openSchoolUi/questionnaire/questionnaire/finish` | Закрывает итог анкеты и возвращает к курсу. | hint: Вернуться к курсу |  |
| <a id="keep"></a>След. ▶️ `openSchoolUi/questionnaire/questionnaire/keep` | Оставляет прежний ответ на вопрос и открывает следующий вопрос. | hint: Оставить прежний ответ и открыть следующий вопрос | → Вызывает UC: [Оставить прежний ответ](../../open-school/questionnaire/keepAnswer.md) |
| <a id="leave"></a>↩️ Закрыть `openSchoolUi/questionnaire/questionnaire/leave` | Закрывает сообщение о закрытой анкете. | hint: Выйти из закрытой анкеты |  |
| <a id="mark"></a>Отметить вариант `openSchoolUi/questionnaire/questionnaire/mark` | Добавляет вариант к отмеченным или снимает отметку; ответ не записывается. | hint: Отметь подходящие варианты; повторное нажатие снимает отметку; input: { code: string } | → Ведёт на экран: [Анкета](questionnaire.md) |
| <a id="next"></a>След. ▶️ `openSchoolUi/questionnaire/questionnaire/next` | Записывает отмеченные варианты и открывает следующий вопрос. | hint: Записать отмеченное и открыть следующий вопрос | → Вызывает UC: [Ответить на вопрос анкеты](../../open-school/questionnaire/answer.md) |
| <a id="pick"></a>Выбрать ответ `openSchoolUi/questionnaire/questionnaire/pick` | Записывает выбранный вариант как ответ на текущий вопрос. | hint: Нажми на подходящий вариант — ответ запишется сразу; input: { code: string } | → Вызывает UC: [Ответить на вопрос анкеты](../../open-school/questionnaire/answer.md) |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/questionnaire/questionnaire/prev` | Возвращает к предыдущему вопросу; ответ на него сохранён. | hint: Вернуться к предыдущему вопросу | → Вызывает UC: [Вернуться к предыдущему вопросу анкеты](../../open-school/questionnaire/goBack.md) |
| <a id="reconsider"></a>🙅 Я передумал `openSchoolUi/questionnaire/questionnaire/reconsider` | Закрывает анкету до первого вопроса: желание не записывается. | hint: Отказаться от анкеты: желание не запишется; confirm: Передумать?; confirmDescription: Желание пройти курс не запишется. | → Вызывает UC: [Прервать анкету](../../open-school/questionnaire/abandon.md) |
| <a id="skip"></a>⏭️ Пропустить `openSchoolUi/questionnaire/questionnaire/skip` | Пропускает уточнение выбранного варианта. | hint: Пропустить уточнение и открыть следующий вопрос | → Вызывает UC: [Пропустить уточнение к ответу](../../open-school/questionnaire/skipClarification.md) |
| <a id="write"></a>✍️ Ответить `openSchoolUi/questionnaire/questionnaire/write` | Записывает текст как ответ на текущий вопрос. | hint: Просто отправь ответ сообщением; input: { text: string } | → Вызывает UC: [Ответить на вопрос анкеты](../../open-school/questionnaire/answer.md) |

## Свойства

- `hint`: Отвечай на вопросы по одному — когда анкета закончится, желание будет записано
- `primary`: write
- `examples`: intro, single, multiple, multipleMarked, other, otherMultiple, clarify, returned, returnedMultiple, text, scale, likertInvite, completed, abandoned, longQuestion

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `questionnaireId` | string (uuid) | да | Идентификатор анкеты |
| `intro` | boolean | нет | Показать приглашение стандартной анкеты перед первым вопросом |
| `picked` | string[] | нет | Набор отмеченных вариантов множественного вопроса: нет — не правили, пустой массив — сняли все отметки |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `kind` | "standard" \| "likert" | да | Вид анкеты: обычная или likert |
| `status` | "invited" \| "in_progress" \| "completed" \| "abandoned" | да | Статус анкеты |
| `inviteText` | string | нет | Текст приглашения к анкете |
| `whyText` | string | нет | Зачем анкета — пояснение респонденту |
| `completionText` | string | нет | Текст после завершения; только у завершённой анкеты |
| `question` | object (поля — в Def, отпечаток e0ef) | нет | Текущий вопрос; только у анкеты в работе |
| `intro` | boolean | нет | Приглашение стандартной анкеты перед первым вопросом (параметр адреса intro) |
| `picks` | object[] (поля — в Def, отпечаток 8746) | нет | Строки вариантов одиночного вопроса; у других видов вопроса нет |
| `marks` | object[] (поля — в Def, отпечаток 8746) | нет | Строки отметок множественного вопроса; у других видов вопроса нет |

### `exits`

```json
[{"name":"completed","label":"✅ Анкета пройдена","description":"Желание пройти курс закреплено."},{"name":"reconsidered","label":"🙅 Анкета закрыта","description":"Захочешь — нажми «Хочу» в карточке курса снова."},{"name":"abandoned","label":"⏹ Анкета прервана","description":"Начать заново можно в карточке курса."},{"name":"skipped","label":"⏭️ Анкета пропущена","description":"Приглашение закрыто."}]
```
