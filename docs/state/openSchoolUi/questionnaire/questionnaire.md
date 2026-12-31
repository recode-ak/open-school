<!-- dmg-core docs gen — не править -->

# Анкета

Вид: Экран (`screen`) · id: `openSchoolUi/questionnaire/questionnaire`

Анкета желающего на курс: кто прочтёт ответы, вопросы по одному, «Готово», итог.

Код: `platform/ui/src/questionnaire/fill-questionnaire/questionnaire.screen.ts`, `frontend/questionnaire/logic/src/fill-questionnaire/questionnaire.scode.ts`, `frontend/questionnaire/chat/src/fill-questionnaire/questionnaire.view.ts`

## Связи

- → Перехватывает ошибку: `dmg-core/SERVER_INTERNAL` (form: true), `dmg-core/SERVICE_UNAVAILABLE` (form: true), [Ответ не того вида](../../open-school/questionnaires/errors.md#answer/ANSWER_DOES_NOT_FIT) (внешний модуль), [Ответ закончен](../../open-school/questionnaires/errors.md#answer/ANSWER_FINISHED) (внешний модуль), [Ответ не полон](../../open-school/questionnaires/errors.md#answer/ANSWER_NOT_WHOLE) (внешний модуль), [Такого варианта нет](../../open-school/questionnaires/errors.md#answer/ANSWER_NO_SUCH_OPTION) (внешний модуль), [Этого вопроса сейчас нет](../../open-school/questionnaires/errors.md#answer/ANSWER_OFF_PATH) (внешний модуль), [Слишком много слов](../../open-school/questionnaires/errors.md#answer/ANSWER_TOO_LONG) (внешний модуль) (field: text), [Круг закрыт](../../open-school/questionnaires/errors.md#round/ROUND_CLOSED) (внешний модуль), [Бросить можно только ожидающее анкету желание](../../open-school/wish/errors.md#wish/WISH_NOT_ABANDONABLE)
- → Читает UC: [Мой ответ в круге](../../open-school/questionnaires/getMyAnswer.md) (внешний модуль)
- ← Включает: [Заполнение анкеты](fillQuestionnaire.md)
- ← Ведёт на экран: [🎓 Хочу пройти курс](../courses/courseCard.md#want), [▶️ Продолжить анкету](../courses/courseWish.md#questionnaire), [🎓 Хочу пройти курс](../courses/courseWish.md#want), [▶️ Продолжить анкету](index.md#courseQuestionnaireTask/continue), [▶️ Начать анкету](questionnaire.md#begin), [След. ▶️](questionnaire.md#keep), [Отметить вариант](questionnaire.md#mark), [◀️ Пред.](questionnaire.md#prev), [⏭️ Пропустить](questionnaire.md#skip), [▶️ Продолжить анкету](index.md#questionnaireTask/continue)
- ← Ведёт на экран: [Продолжим анкету](questionnaireContinue.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 13 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="abandon"></a>⏹ Прервать анкету `openSchoolUi/questionnaire/questionnaire/abandon` | Прерывает анкету: желание пройти курс не будет записано. | hint: Прервать анкету: желание не будет записано; confirm: Прервать анкету?; confirmDescription: Желание пройти курс не будет записано. «Нет» — ответы останутся, продолжишь с того же места.; back: true | → Вызывает UC: [Прервать анкету курса](../../open-school/wish/abandonCourseQuestionnaire.md) |
| <a id="begin"></a>▶️ Начать анкету `openSchoolUi/questionnaire/questionnaire/begin` | Открывает первый вопрос анкеты вместо приглашения. | hint: Открыть первый вопрос | → Ведёт на экран: [Анкета](questionnaire.md) |
| <a id="complete"></a>✅ Готово `openSchoolUi/questionnaire/questionnaire/complete` | Заканчивает анкету: желание записано, ответы видны организаторам и ментору и больше не меняются. | hint: Закончить анкету и записать желание | → Вызывает UC: [Закончить анкету курса](../../open-school/wish/finishCourseQuestionnaire.md) |
| <a id="finish"></a>🎓 К курсу `openSchoolUi/questionnaire/questionnaire/finish` | Закрывает итог анкеты и возвращает к курсу. | hint: Вернуться к курсу |  |
| <a id="keep"></a>След. ▶️ `openSchoolUi/questionnaire/questionnaire/keep` | Оставляет прежний ответ на вопрос и открывает следующий вопрос. | hint: Оставить прежний ответ и открыть следующий вопрос | → Ведёт на экран: [Анкета](questionnaire.md) |
| <a id="leave"></a>↩️ Закрыть `openSchoolUi/questionnaire/questionnaire/leave` | Закрывает сообщение о закрытой анкете. | hint: Выйти из закрытой анкеты |  |
| <a id="mark"></a>Отметить вариант `openSchoolUi/questionnaire/questionnaire/mark` | Добавляет вариант к отмеченным или снимает отметку; ответ не записывается. | hint: Отметь подходящие варианты; повторное нажатие снимает отметку; input: { code: string } | → Ведёт на экран: [Анкета](questionnaire.md) |
| <a id="next"></a>След. ▶️ `openSchoolUi/questionnaire/questionnaire/next` | Записывает отмеченные варианты и открывает следующий вопрос. | hint: Записать отмеченное и открыть следующий вопрос | → Вызывает UC: [Сохранить ответ на вопрос](../../open-school/questionnaires/saveAnswer.md) (внешний модуль) |
| <a id="pick"></a>Выбрать ответ `openSchoolUi/questionnaire/questionnaire/pick` | Записывает выбранный вариант как ответ на текущий вопрос. | hint: Нажми на подходящий вариант — ответ запишется сразу; input: { code: string } | → Вызывает UC: [Сохранить ответ на вопрос](../../open-school/questionnaires/saveAnswer.md) (внешний модуль) |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/questionnaire/questionnaire/prev` | Возвращает к предыдущему вопросу; ответ на него сохранён. | hint: Вернуться к предыдущему вопросу | → Ведёт на экран: [Анкета](questionnaire.md) |
| <a id="reconsider"></a>🙅 Я передумал `openSchoolUi/questionnaire/questionnaire/reconsider` | Закрывает анкету до первого вопроса: желание не записывается. | hint: Отказаться от анкеты: желание не запишется; confirm: Передумать?; confirmDescription: Желание пройти курс не запишется. | → Вызывает UC: [Прервать анкету курса](../../open-school/wish/abandonCourseQuestionnaire.md) |
| <a id="skip"></a>⏭️ Пропустить `openSchoolUi/questionnaire/questionnaire/skip` | Пропускает уточнение выбранного варианта. | hint: Пропустить уточнение и открыть следующий вопрос | → Ведёт на экран: [Анкета](questionnaire.md) |
| <a id="write"></a>✍️ Ответить `openSchoolUi/questionnaire/questionnaire/write` | Записывает текст как ответ на текущий вопрос. | hint: Просто отправь ответ сообщением; input: { text: string } | → Вызывает UC: [Сохранить ответ на вопрос](../../open-school/questionnaires/saveAnswer.md) (внешний модуль) |

## Свойства

- `hint`: Отвечай на вопросы по одному — в конце нажми «Готово», и желание будет записано
- `primary`: write
- `examples`: intro, single, multiple, multipleMarked, other, otherMultiple, clarify, returned, returnedMultiple, text, ready, completed, abandoned, longQuestion

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `questionnaireId` | string (uuid) | да | Идентификатор анкеты |
| `intro` | boolean | нет | Показать приглашение и кто прочтёт ответы перед первым вопросом |
| `at` | string | нет | Код вопроса, который показать; нет или его уже не спрашивают — первый без ответа |
| `clarify` | boolean | нет | Ждём уточнение к выбранному варианту вопроса at |
| `picked` | string[] | нет | Набор отмеченных вариантов множественного вопроса: нет — не правили, пустой массив — сняли все отметки |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `status` | "in_progress" \| "ready" \| "completed" \| "abandoned" | да | Отвечает; ответил на всё, но «Готово» не нажал; закончил; анкета закрыта без ответа |
| `intro` | boolean | нет | Приглашение перед первым вопросом (параметр intro) |
| `inviteText` | string | нет | Слова курса над первым вопросом |
| `completionText` | string | нет | Слова курса после «Готово» |
| `question` | object (поля — в Def, отпечаток 2907) | нет |  |
| `previous` | string | нет | Вопрос перед этим; нет — это первый |
| `next` | string | нет | Вопрос за этим; нет — это последний |
| `picks` | object[] (поля — в Def, отпечаток 8746) | нет | Строки вариантов одиночного вопроса; у других видов вопроса нет |
| `marks` | object[] (поля — в Def, отпечаток 8746) | нет | Строки отметок множественного вопроса; у других видов вопроса нет |

### `exits`

```json
[{"name":"completed","label":"✅ Анкета пройдена","description":"Желание пройти курс закреплено."},{"name":"reconsidered","label":"🙅 Анкета закрыта","description":"Захочешь — нажми «Хочу» в карточке курса снова."},{"name":"abandoned","label":"⏹ Анкета прервана","description":"Начать заново можно в карточке курса."}]
```

### `notes`

```json
[{"name":"notNow","label":"Сейчас не получилось. Попробуй ещё раз через несколько минут.","description":"polis не ответил: повтор доведёт до конца."}]
```
