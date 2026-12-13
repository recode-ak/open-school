<!-- dmg-core docs gen — не править -->

# 📋 Мои задачи

Вид: Экран (`screen`) · id: `openSchoolUi/tasks/myTasks`

Дела, которые ждут меня, по одному: «k из N», карточка дела и кнопки решения. Карточка начинается видом дела и пояснением: что за дело и чего от меня ждут. Заявка в группу студентов — кто подал (имя и ник-ссылка) и сколько ждёт, «Принять заявку», «Отклонить заявку» (шаг необязательного слова организатора вместо подтверждения), строка о закрытом личном чате, если бот не сможет написать подавшему, и «Профиль» подавшего. Участник группы студентов без основания — кто вошёл (имя и ник-ссылка) и сколько ждёт — с момента входа, «Исключить» (шаг необязательного слова организатора вместо подтверждения), «Оставить» с подтверждением, строка о закрытом личном чате, если бот не сможет написать участнику, и «Профиль» участника. Начатая анкета — курс, сколько вопросов осталось и что желание пройти курс пока не записано, пока анкета не завершена; «Продолжить анкету» открывает её на текущем вопросе, «Прервать анкету» — с подтверждением, как в самой анкете, без строки итога; дело, чья анкета уже завершена или прервана, не показывается и не считается. После решения на месте карточки — следующая со строкой итога. Дел нет — «Ничего не ждёт»; дело незнакомого вида — карточка без кнопок «реши по сообщению-уведомлению».

Код: `platform/ui/src/tasks/view-my-tasks/my-tasks.screen.ts`, `frontend/tasks/logic/src/view-my-tasks/my-tasks.scode.ts`, `frontend/tasks/chat/src/view-my-tasks/my-tasks.view.ts`

## Связи

- → Перехватывает ошибку: [Анкета не активна](../../open-school/questionnaire/errors.md#questionnaire/QUESTIONNAIRE_NOT_ACTIVE), [У участника появилось основание — решать нечего](../../open-school/stream/errors.md#group-participant/GROUP_PARTICIPANT_HAS_BASIS), [Участник группы не найден](../../open-school/stream/errors.md#group-participant/GROUP_PARTICIPANT_NOT_FOUND), [Участник уже не в списке](../../open-school/stream/errors.md#group-participant/GROUP_PARTICIPANT_NOT_OUTSIDER), [Заявка уже решена](../../open-school/stream/errors.md#group-participant/GROUP_PARTICIPANT_REQUEST_NOT_PENDING)
- → Читает UC: [Курс](../../open-school/course/getCourse.md), [Получить анкету для респондента](../../open-school/questionnaire/getRespondentView.md), [Заявка на вход в группу](../../open-school/stream/getGroupJoinRequest.md), [Участник без основания](../../open-school/stream/getGroupOutsider.md), [Мои задачи](../../open-school/task/listMyTasks.md), [Пользователи по списку UUID](../../open-school/user/getUsersByIds.md)
- ← Открывает экран: [Мои задачи](../../index.md#openSchoolBot/enter-tasks)
- ← Вход: [Бот платформы](../../index.md#openSchoolBot)
- ← Включает: [Мои задачи](viewMyTasks.md)
- ← Ведёт на экран: [📋 Мои задачи](../home/homeMenu.md#tasks), [След. ▶️](myTasks.md#next), [◀️ Пред.](myTasks.md#prev)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 10 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="abandonQuestionnaire"></a>⏹ Прервать анкету `openSchoolUi/tasks/myTasks/abandonQuestionnaire` | Прерывает анкету карточки: желание пройти курс не будет записано; подтверждение — как в самой анкете; на месте карточки — следующая, строки итога нет. | hint: Прервать анкету: желание не будет записано; confirm: Прервать анкету?; confirmDescription: Желание пройти курс не будет записано. «Нет» — ответы останутся, продолжишь с того же места. | → Вызывает UC: [Прервать анкету](../../open-school/questionnaire/abandon.md) |
| <a id="approve"></a>✅ Принять заявку `openSchoolUi/tasks/myTasks/approve` | Принимает заявку карточки: человека пускают в группу студентов; на месте карточки — следующая со строкой итога. | hint: Пустить в группу студентов школы | → Вызывает UC: [Одобрить заявку на вход в группу](../../open-school/stream/approveJoinRequest.md) |
| <a id="continueQuestionnaire"></a>▶️ Продолжить анкету `openSchoolUi/tasks/myTasks/continueQuestionnaire` | Открывает анкету карточки на текущем вопросе с прежними ответами. | hint: Заверши анкету — и желание будет записано | → Ведёт на экран: [Анкета](../questionnaire/questionnaire.md) |
| <a id="decline"></a>❌ Отклонить заявку `openSchoolUi/tasks/myTasks/decline` | Отклоняет заявку карточки: человека в группу не пускают, бот пишет ему причину и слово организатора, если оно есть; подтверждение — шаг слова, кнопка «Отклонить без слова» пропускает слово и отклоняет; на месте карточки — следующая со строкой итога. | hint: Отказать — бот напишет ему причину; input: { note: string } | → Вызывает UC: [Отклонить заявку на вход в группу](../../open-school/stream/declineJoinRequest.md) |
| <a id="exclude"></a>🚪 Исключить `openSchoolUi/tasks/myTasks/exclude` | Исключает участника карточки из группы студентов: бот пишет ему причину и слово организатора, если оно есть; подтверждение — шаг слова, кнопка «Исключить без слова» пропускает слово и исключает; на месте карточки — следующая со строкой итога. | hint: Вывести из группы — бот напишет ему почему; input: { note: string } | → Вызывает UC: [Исключить постороннего из группы](../../open-school/stream/excludeOutsider.md) |
| <a id="keep"></a>✅ Оставить `openSchoolUi/tasks/myTasks/keep` | Оставляет участника карточки в группе студентов; на месте карточки — следующая со строкой итога. | hint: Оставить человека в группе студентов; confirm: Оставить в группе студентов школы?; confirmDescription: Больше спрашивать о нём не буду. | → Вызывает UC: [Оставить участника без основания](../../open-school/stream/keepOutsider.md) |
| <a id="mainMenu"></a>↩️ Главное меню `openSchoolUi/tasks/myTasks/mainMenu` | Возврат в главное меню. | back: true |  |
| <a id="next"></a>След. ▶️ `openSchoolUi/tasks/myTasks/next` | Следующее дело — то, что ждёт меньше. | hint: Показать следующее дело | → Ведёт на экран: [📋 Мои задачи](myTasks.md) |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/tasks/myTasks/prev` | Предыдущее дело — то, что ждёт дольше. | hint: Вернуться к предыдущему делу | → Ведёт на экран: [📋 Мои задачи](myTasks.md) |
| <a id="profile"></a>👤 Профиль `openSchoolUi/tasks/myTasks/profile` | Профиль человека карточки — подавшего заявку или участника без основания: имя, достижения, связь с ним; виден, когда профиль прочитан. | hint: Посмотреть профиль | → Ведёт на экран: [👤 Профиль](../profile/profile.md) |

## Свойства

- `hint`: Дела, которые ждут тебя
- `primary`: approve
- `examples`: request, noNick, noProfile, closedChat, today, noMoment, approvedNext, declinedLast, already, empty, other, long, outsider, outsiderClosedChat, outsiderToday, outsiderNoMoment, keptNext, excludedLast, outsiderAlready, outsiderGone, outsiderLong, questionnaire, questionnaireNoCourse, questionnaireLong

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `page` | integer | нет | Номер карточки с нуля; нет — первая |
| `decidedKind` | "groupJoinRequest" \| "groupOutsider" | нет | Вид дела, решённого последним нажатием: заявка в группу студентов или участник без основания |
| `decidedKey` | string (uuid) | нет | Идентификатор дела, решённого последним нажатием, у владельца: у заявки в группу и участника без основания — участник группы; без вида строки итога нет |
| `alreadyDecided` | boolean | нет | Решение отказало: дело уже решил кто-то другой; нет — решено этим нажатием |

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `total` | integer | да | Сколько дел ждёт меня |
| `page` | integer | да | Фактический номер карточки с нуля; дел нет — 0 |
| `card` | object \| object \| object \| object (поля — в Def) | нет | Карточка дела страницы; дел нет — поля нет |
| `decided` | object \| object (поля — в Def) | нет | Строка итога прошлого нажатия по виду дела: по статусу у владельца; дело ждёт или не прочитано — поля нет |

### `exits`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Открываю главное меню."}]
```
