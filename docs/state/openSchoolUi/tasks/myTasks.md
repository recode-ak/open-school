<!-- dmg-core docs gen — не править -->

# 📋 На мне

Вид: Экран (`screen`) · id: `openSchoolUi/tasks/myTasks`

Задачи, которые ждут меня, по одному: «k из N» и карточка задачи. Карточку приносит модуль-владелец задачи: что случилось, сведения и варианты решения — у каждого «что будет»; после решения на месте карточки — следующая задача и заметка итога. О ком задача — имя и ник-ссылка, строка о закрытом личном чате, если бот не сможет человеку написать, и «Профиль»; сколько задача ждёт — дни с даты начала. Задача, которая уже не ждёт, не показывается и не считается. Задач нет — «Ничего не ждёт»; задача вида без карточки — «реши по сообщению-уведомлению». Отказ чтения человека — «о ком» без имени и ника, отказ чтения закрытого чата — без строки о нём.

Код: `platform/ui/src/tasks/view-my-tasks/my-tasks.screen.ts`, `frontend/tasks/logic/src/view-my-tasks/my-tasks.scode.ts`, `frontend/tasks/chat/src/view-my-tasks/my-tasks.view.ts`

## Связи

- → Ставит место: [Вид задачи](index.md#taskKind) (at: card.case)
- → Читает UC: [У кого закрыта личка бота](../../open-school/member/listClosedChannels.md), [На мне](../../open-school/task/listMyTasks.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Открывает экран: [На мне](../../index.md#openSchoolBot/enter-tasks)
- ← Вход: [Бот платформы](../../index.md#openSchoolBot)
- ← Включает: [На мне](viewMyTasks.md)
- ← Ведёт на экран: [На мне](../agent/agent.md#toTasks), [📋 На мне](../home/homeMenu.md#tasks), [След. ▶️](myTasks.md#next), [◀️ Пред.](myTasks.md#prev)
- ← Ведёт на экран: [📋 Новая задача](newCase.md), [📋 Задачи ждут тебя](tasksReminder.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 4 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="mainMenu"></a>↩️ Главное меню `openSchoolUi/tasks/myTasks/mainMenu` | Возврат в главное меню. | back: true |  |
| <a id="next"></a>След. ▶️ `openSchoolUi/tasks/myTasks/next` | Следующая задача — та, что ждёт меньше. | hint: Показать следующую задачу | → Ведёт на экран: [📋 На мне](myTasks.md) |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/tasks/myTasks/prev` | Предыдущая задача — та, что ждёт дольше. | hint: Вернуться к предыдущей задаче | → Ведёт на экран: [📋 На мне](myTasks.md) |
| <a id="profile"></a>👤 Профиль `openSchoolUi/tasks/myTasks/profile` | Профиль человека, о ком задача: имя, достижения, связь с ним; виден, когда профиль прочитан. | hint: Посмотреть профиль | → Ведёт на экран: [👤 Профиль](../profile/profile.md) |

## Свойства

- `hint`: Задачи, которые ждут тебя
- `examples`: case, noNick, noProfile, closedChat, today, self, disabledVariant, other, empty, long

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `page` | integer | нет | Номер карточки с нуля; нет — первая |
| `kind` | string | нет | Вид задачи: модуль-владелец и имя задачи |
| `key` | string | нет | Ключ задачи у владельца |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `total` | integer | да | Сколько задач ждёт меня |
| `page` | integer | да | Фактический номер карточки с нуля; задач нет — 0 |
| `card` | object \| object (поля — в Def, отпечаток dad5) | нет | Карточка задачи страницы; задач нет — поля нет |

### `exits`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Открываю главное меню."}]
```
