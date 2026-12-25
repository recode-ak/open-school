<!-- dmg-core docs gen — не править -->

# 📋 Мои задачи

Вид: Экран (`screen`) · id: `openSchoolUi/tasks/myTasks`

Дела, которые ждут меня, по одному: «k из N» и карточка дела. Карточку приносит модуль-владелец дела: что случилось, сведения и варианты решения — у каждого «что будет»; после решения на месте карточки — следующее дело и заметка итога. О ком дело — имя и ник-ссылка, строка о закрытом личном чате, если бот не сможет человеку написать, и «Профиль»; сколько дело ждёт — дни с даты начала. Дело, которое уже не ждёт, не показывается и не считается. Дел нет — «Ничего не ждёт»; дело вида без карточки — «реши по сообщению-уведомлению». Отказ чтения человека — «о ком» без имени и ника, отказ чтения закрытого чата — без строки о нём.

Код: `platform/ui/src/tasks/view-my-tasks/my-tasks.screen.ts`, `frontend/tasks/logic/src/view-my-tasks/my-tasks.scode.ts`, `frontend/tasks/chat/src/view-my-tasks/my-tasks.view.ts`

## Связи

- → Ставит место: [Вид дела](index.md#taskKind) (at: card.case)
- → Читает UC: [У кого закрыта личка бота](../../open-school/member/listClosedChannels.md), [Мои задачи](../../open-school/task/listMyTasks.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Открывает экран: [Мои задачи](../../index.md#openSchoolBot/enter-tasks)
- ← Вход: [Бот платформы](../../index.md#openSchoolBot)
- ← Включает: [Мои задачи](viewMyTasks.md)
- ← Ведёт на экран: [Мои задачи](../agent/agent.md#toTasks), [📋 Мои задачи](../home/homeMenu.md#tasks), [След. ▶️](myTasks.md#next), [◀️ Пред.](myTasks.md#prev)
- ← Ведёт на экран: [📋 Новое дело](newCase.md), [📋 Дела ждут тебя](tasksReminder.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 4 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="mainMenu"></a>↩️ Главное меню `openSchoolUi/tasks/myTasks/mainMenu` | Возврат в главное меню. | back: true |  |
| <a id="next"></a>След. ▶️ `openSchoolUi/tasks/myTasks/next` | Следующее дело — то, что ждёт меньше. | hint: Показать следующее дело | → Ведёт на экран: [📋 Мои задачи](myTasks.md) |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/tasks/myTasks/prev` | Предыдущее дело — то, что ждёт дольше. | hint: Вернуться к предыдущему делу | → Ведёт на экран: [📋 Мои задачи](myTasks.md) |
| <a id="profile"></a>👤 Профиль `openSchoolUi/tasks/myTasks/profile` | Профиль человека, о ком дело: имя, достижения, связь с ним; виден, когда профиль прочитан. | hint: Посмотреть профиль | → Ведёт на экран: [👤 Профиль](../profile/profile.md) |

## Свойства

- `hint`: Дела, которые ждут тебя
- `examples`: case, noNick, noProfile, closedChat, today, self, disabledVariant, other, empty, long

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `page` | integer | нет | Номер карточки с нуля; нет — первая |
| `kind` | string | нет | Вид задачи: модуль-владелец и имя дела |
| `key` | string | нет | Ключ дела у владельца |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `total` | integer | да | Сколько дел ждёт меня |
| `page` | integer | да | Фактический номер карточки с нуля; дел нет — 0 |
| `card` | object \| object (поля — в Def, отпечаток 7dbf) | нет | Карточка дела страницы; дел нет — поля нет |

### `exits`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Открываю главное меню."}]
```
