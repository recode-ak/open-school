<!-- dmg-core docs gen — не править -->

# Анкета

Карта графа: что есть и кто с кем связан. Логики внутри узлов (ветвления, порядок проверок), значений (сроки, лимиты), текстов интерфейса, вызовов вне графа (скрипты) и тестов здесь нет — они в коде, путь — строка «Код:».

Вид: UI-модуль (`uiModule`) · id: `openSchoolUi/questionnaire`

Анкета желающего на курс: приглашение, вопросы, итог, напоминание.

Код: `platform/ui/src/questionnaire/questionnaire.ui-module.ts`

## Состав

| Вид | Узлов |
|---|---|
| Сторис | 1 |
| Экран | 1 |
| Уведомление | 1 |
| Действие экрана | 13 |
| Вклад | 2 |
| Вариант вклада | 4 |

## Сторис

| Узел | Описание | Свойства |
|---|---|---|
| [Заполнение анкеты](fillQuestionnaire.md) `fillQuestionnaire` | Желающий на курс отвечает на вопросы по одному, нажимает «Готово» и получает итог. | hint: Ответь на вопросы анкеты, чтобы желание пройти курс закрепилось; callers: user; goal: чтобы записать желание пройти курс; start: openSchoolUi/questionnaire/questionnaire |

## Экран

| Узел | Описание | Свойства |
|---|---|---|
| [Анкета](questionnaire.md) `questionnaire` | Анкета желающего на курс: кто прочтёт ответы, вопросы по одному, «Готово», итог. | hint: Отвечай на вопросы по одному — в конце нажми «Готово», и желание будет записано; primary: write; examples: intro, single, multiple, multipleMarked, other, otherMultiple, clarify, returned, returnedMultiple, text, ready, completed, abandoned, longQuestion |

## Уведомление

| Узел | Описание | Свойства |
|---|---|---|
| [Продолжим анкету](questionnaireContinue.md) `questionnaireContinue` | Желающий начал анкету и перестал отвечать: напоминание через сутки и через неделю молчания — ответы сохранены, приглашение на набор только после анкеты. | examples: course, ready, noCourse |

## Вклад

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="courseQuestionnaireTask"></a>Начатая анкета `openSchoolUi/questionnaire/courseQuestionnaireTask` | Задача «На мне»: начатая анкета ждёт, когда человек её завершит, — продолжить или прервать. | key: wish.questionnaire; data: { questionnaireId: string (uuid), courseTitle: string, remaining: integer, total: integer } | → Вкладывает в место: [Вид задачи](../tasks/index.md#taskKind)<br>→ Читает UC: [Курс](../../open-school/course/getCourse.md), [Мой ответ в круге](../../open-school/questionnaires/getMyAnswer.md) (внешний модуль) |
| <a id="questionnaireTask"></a>Начатая анкета, перенесённая `openSchoolUi/questionnaire/questionnaireTask` | Задача «На мне» об анкете, начатой до переноса в polis: продолжить или прервать. | key: questionnaire.complete; data: { questionnaireId: string (uuid), courseTitle: string, remaining: integer, total: integer } | → Вкладывает в место: [Вид задачи](../tasks/index.md#taskKind)<br>→ Читает UC: [Курс](../../open-school/course/getCourse.md), [Мой ответ в круге](../../open-school/questionnaires/getMyAnswer.md) (внешний модуль) |

## Вариант вклада

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="courseQuestionnaireTask/abandon"></a>⏹ Прервать анкету `openSchoolUi/questionnaire/courseQuestionnaireTask/abandon` | Прерывает анкету: желание пройти курс не будет записано; подтверждение — как в самой анкете; на месте карточки — следующая задача, заметки итога нет. | hint: Прервать анкету: желание не будет записано; confirm: Прервать анкету?; confirmDescription: Желание пройти курс не будет записано. «Нет» — ответы останутся, продолжишь с того же места.; kind: press; effect: желание не запишется; начать заново можно с карточки курса | → Перехватывает ошибку: `dmg-core/SERVER_INTERNAL`, `dmg-core/SERVICE_UNAVAILABLE`, [Бросить можно только ожидающее анкету желание](../../open-school/wish/errors.md#wish/WISH_NOT_ABANDONABLE)<br>→ Вызывает UC: [Прервать анкету курса](../../open-school/wish/abandonCourseQuestionnaire.md) |
| <a id="courseQuestionnaireTask/continue"></a>▶️ Продолжить анкету `openSchoolUi/questionnaire/courseQuestionnaireTask/continue` | Открывает анкету на текущем вопросе с прежними ответами. | hint: Заверши анкету — и желание будет записано; kind: go; effect: откроется следующий вопрос, ответы сохранены | → Ведёт на экран: [Анкета](questionnaire.md) |
| <a id="questionnaireTask/abandon"></a>⏹ Прервать анкету `openSchoolUi/questionnaire/questionnaireTask/abandon` | Прерывает анкету: желание пройти курс не будет записано; подтверждение — как в самой анкете; на месте карточки — следующая задача, заметки итога нет. | hint: Прервать анкету: желание не будет записано; confirm: Прервать анкету?; confirmDescription: Желание пройти курс не будет записано. «Нет» — ответы останутся, продолжишь с того же места.; kind: press; effect: желание не запишется; начать заново можно с карточки курса | → Перехватывает ошибку: `dmg-core/SERVER_INTERNAL`, `dmg-core/SERVICE_UNAVAILABLE`, [Бросить можно только ожидающее анкету желание](../../open-school/wish/errors.md#wish/WISH_NOT_ABANDONABLE)<br>→ Вызывает UC: [Прервать анкету курса](../../open-school/wish/abandonCourseQuestionnaire.md) |
| <a id="questionnaireTask/continue"></a>▶️ Продолжить анкету `openSchoolUi/questionnaire/questionnaireTask/continue` | Открывает анкету на текущем вопросе с прежними ответами. | hint: Заверши анкету — и желание будет записано; kind: go; effect: откроется следующий вопрос, ответы сохранены | → Ведёт на экран: [Анкета](questionnaire.md) |
