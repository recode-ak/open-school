<!-- dmg-core docs gen — не править -->

# Анкета

Карта графа: что есть и кто с кем связан. Логики внутри узлов (ветвления, порядок проверок), значений (сроки, лимиты), текстов интерфейса, вызовов вне графа (скрипты) и тестов здесь нет — они в коде, путь — строка «Код:».

Вид: UI-модуль (`uiModule`) · id: `openSchoolUi/questionnaire`

Анкета респондента: приглашение, вопросы, итог, напоминания.

Код: `platform/ui/src/questionnaire/questionnaire.ui-module.ts`

## Состав

| Вид | Узлов |
|---|---|
| Сторис | 1 |
| Экран | 1 |
| Уведомление | 2 |
| Действие экрана | 14 |
| Вклад | 1 |
| Вариант вклада | 2 |

## Сторис

| Узел | Описание | Свойства |
|---|---|---|
| [Заполнение анкеты](fillQuestionnaire.md) `fillQuestionnaire` | Респондент принимает приглашение, отвечает на вопросы по одному и получает итог. | hint: Ответь на вопросы анкеты, чтобы желание пройти курс закрепилось; callers: user; goal: чтобы записать желание пройти курс; start: openSchoolUi/questionnaire/questionnaire |

## Экран

| Узел | Описание | Свойства |
|---|---|---|
| [Анкета](questionnaire.md) `questionnaire` | Анкета респондента: приглашение, вопросы по одному, итог и закрытая анкета. | hint: Отвечай на вопросы по одному — когда анкета закончится, желание будет записано; primary: write; examples: intro, single, multiple, multipleMarked, other, otherMultiple, clarify, returned, returnedMultiple, text, scale, likertInvite, completed, abandoned, longQuestion |

## Уведомление

| Узел | Описание | Свойства |
|---|---|---|
| [Продолжим анкету](questionnaireContinue.md) `questionnaireContinue` | Респондент начал анкету и перестал отвечать: напоминание через сутки и через неделю простоя — ответы сохранены, приглашение на набор только после анкеты. | examples: course, noCourse |
| [Приглашение на анкету](questionnaireInvited.md) `questionnaireInvited` | Респонденту пришло приглашение пройти короткую анкету: принять или пропустить. | examples: sample |

## Вклад

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="questionnaireTask"></a>Начатая анкета `openSchoolUi/questionnaire/questionnaireTask` | Дело «Моих задач»: начатая анкета ждёт, когда респондент её завершит, — продолжить или прервать. | key: questionnaire.complete; data: { questionnaireId: string (uuid), about: string, courseLine: string, remaining: integer, total: integer } | → Вкладывает в место: [Вид дела](../tasks/index.md#taskKind)<br>→ Читает UC: [Курс](../../open-school/course/getCourse.md), [Получить анкету для респондента](../../open-school/questionnaire/getRespondentView.md) |

## Вариант вклада

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="questionnaireTask/abandon"></a>⏹ Прервать анкету `openSchoolUi/questionnaire/questionnaireTask/abandon` | Прерывает анкету: желание пройти курс не будет записано; подтверждение — как в самой анкете; на месте карточки — следующее дело, заметки итога нет. | hint: Прервать анкету: желание не будет записано; confirm: Прервать анкету?; confirmDescription: Желание пройти курс не будет записано. «Нет» — ответы останутся, продолжишь с того же места.; kind: press; effect: желание не запишется; начать заново можно с карточки курса | → Перехватывает ошибку: [Анкета не активна](../../open-school/questionnaire/errors.md#questionnaire/QUESTIONNAIRE_NOT_ACTIVE)<br>→ Вызывает UC: [Прервать анкету](../../open-school/questionnaire/abandon.md) |
| <a id="questionnaireTask/continue"></a>▶️ Продолжить анкету `openSchoolUi/questionnaire/questionnaireTask/continue` | Открывает анкету на текущем вопросе с прежними ответами. | hint: Заверши анкету — и желание будет записано; kind: go; effect: откроется следующий вопрос, ответы сохранены | → Ведёт на экран: [Анкета](questionnaire.md) |
