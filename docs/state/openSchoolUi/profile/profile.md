<!-- dmg-core docs gen — не править -->

# 👤 Профиль

Вид: Экран (`screen`) · id: `openSchoolUi/profile/profile`

Карточка человека: имя (временное — «Без имени», как есть), ник-ссылка, дата регистрации, название школы, сводка участия — сколько потоков учился, сколько вёл, сколько курсов написал (только то, что есть). Владелец (без userId или со своим) видит «Имя» и «Часовой пояс»; чужой — без ника, подсказку со ссылкой на группу сообщества. Кнопки окон «Студенчество», «Менторство» и «Авторство» — у всех, по участию. Чтения потоков, «веду потоки», курсов декоративны: отказ скрывает свою строку, а о чём промолчал сервис потоков, сказано строкой «данные не получены» без кнопки окна; человека нет или его чтение отказало — отказ экрана.

Код: `platform/ui/src/profile/view-profile/profile.screen.ts`, `frontend/profile/logic/src/view-profile/profile.scode.ts`, `frontend/profile/chat/src/view-profile/profile.view.ts`

## Связи

- → Читает UC: [Курсы](../../open-school/course/listCourses.md), [Учёба человека](../../open-school/stream/getUserStudy.md), [Потоки](../../open-school/stream/listStreams.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Профиль](viewProfile.md)
- ← Ведёт на экран: [Профиль](../agent/agent.md#toProfile), [👤 Профиль](../home/homeMenu.md#profile), [👤 Профиль](../mentoring/studentHistory.md#profile), [👤 Профиль](../streams/enrollmentRequest.md#profile), [👤 Профиль](../streams/returnRequest.md#profile), [👤 Ментор](../streams/streamCard.md#profile), [👤 Профиль](../streams/studentCard.md#profile), [👤 Профиль](../tasks/myTasks.md#profile)
- ← Ведёт на экран: [Студент не занимается — скоро запись](../streams/lapseReported.md), [Студент на паузе](../streams/pauseReported.md)
- ← Направляет исход: [Профиль](viewProfile.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 6 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="authoring"></a>✍️ Авторство `openSchoolUi/profile/profile/authoring` | Окно «Авторство»: по карточке на курс человека. Видно всем, если он написал курсы. | hint: Что написал человек | → Ведёт на экран: [✍️ Авторство](profileAuthoring.md) |
| <a id="community"></a>👥 Группа сообщества `openSchoolUi/profile/profile/community` | Ссылка на группу сообщества школы: связь с человеком без ника в Telegram; у владельца и у человека с ником кнопки нет. | link: communityUrl |  |
| <a id="mentoring"></a>🧭 Менторство `openSchoolUi/profile/profile/mentoring` | Окно «Менторство»: по карточке на поток, который вёл человек, — даты, студенты и их исходы. Видно всем, если человек вёл потоки. | hint: Какие потоки вёл человек | → Ведёт на экран: [🧭 Менторство](profileMentoring.md) |
| <a id="rename"></a>✏️ Имя `openSchoolUi/profile/profile/rename` | Владелец задаёт своё имя — `renameUser`; непригодное имя получает замечание у поля, пригодное ведёт выходом «Имя сохранено» обратно в карточку. | hint: Впиши имя, под которым тебя узнают ментор и одногруппники; input: { name: string } | → Вызывает UC: [Сменить имя](../../open-school/user/renameUser.md) (внешний модуль) |
| <a id="study"></a>🎓 Студенчество `openSchoolUi/profile/profile/study` | Карточка студента по человеку: потоки, где он учился, по одной карточке с итогами учёбы, прогрессом и временем. Видно всем, если человек учился. | hint: Где и как человек учился | → Ведёт на экран: [🎓 Карточка студента](../streams/studentCard.md) |
| <a id="timeZone"></a>🕐 Часовой пояс `openSchoolUi/profile/profile/timeZone` | Владелец открывает экран своего часового пояса: выбор города и зона текстом. | hint: Настрой, по какому времени показывать тебе даты | → Ведёт на экран: [🕐 Часовой пояс](timeZone.md) |

## Свойства

- `hint`: Кто этот человек и как с ним связаться
- `examples`: own, ownTemporary, other, otherNoNick, newcomer, streamsSilent, everything

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userId` | string (uuid) | нет | Идентификатор человека, чей профиль открыт; нет — свой |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `person` | object (поля — в Def, отпечаток 5e21) | да |  |
| `createdAt` | integer | да | Время регистрации человека |
| `owner` | boolean | да | Профиль свой: смотрит сам человек |
| `participation` | object (поля — в Def, отпечаток cea6) | да |  |
| `silentKinds` | "student" \| "mentor"[] | нет | Виды участия, о которых сервис не ответил: есть ли они, неизвестно; ответил — нет |
| `communityUrl` | string | да | Ссылка на группу сообщества школы — связь без ника |
| `schoolName` | string | да | Название школы |

### `exits`

```json
[{"name":"renamed","label":"✅ Имя сохранено","description":"Теперь другие видят тебя под этим именем."}]
```
