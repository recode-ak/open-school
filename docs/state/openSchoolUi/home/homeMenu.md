<!-- dmg-core docs gen — не править -->

# Главное меню

Вид: Экран (`screen`) · id: `openSchoolUi/home/homeMenu`

Приветствие и разделы школы: «Школа», «Курсы» и «Профиль» видны всем, «Моя учёба» — студенту, «На мне» с числом задач — тому, чьего решения ждут задачи, «Менторинг» — ментору школы и модератору; имя временное — просьба вписать его в профиле.

Код: `platform/ui/src/home/open-menu/home-menu.screen.ts`, `frontend/home/logic/src/open-menu/home-menu.scode.ts`, `frontend/home/chat/src/open-menu/home-menu.view.ts`

## Связи

- → Читает UC: [Мои записи](../../open-school/stream/listOwnStudents.md), [На мне](../../open-school/task/listMyTasks.md)
- ← Открывает экран: [Главное меню](../../index.md#openSchoolBot/enter-start)
- ← Вход: [Бот платформы](../../index.md#openSchoolBot)
- ← Включает: [Главное меню](openMenu.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 6 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="courses"></a>📖 Курсы `openSchoolUi/home/homeMenu/courses` | Каталог курсов школы. |  | → Ведёт на экран: [Карточка курса](../courses/courseCard.md) |
| <a id="mentoring"></a>🛠️ Менторинг `openSchoolUi/home/homeMenu/mentoring` | Потоки ментора; кнопка видна ментору школы и модератору. |  | → Ведёт на экран: [📋 Мои потоки](../mentoring/mentorStreams.md) |
| <a id="profile"></a>👤 Профиль `openSchoolUi/home/homeMenu/profile` | Свой профиль: имя, достижения, потоки, настройки. | hint: Твоё имя, достижения и настройки — так тебя видят другие | → Ведёт на экран: [👤 Профиль](../profile/profile.md) |
| <a id="school"></a>🏫 Школа `openSchoolUi/home/homeMenu/school` | Визитная карточка школы: кто мы, где учим, отзывы. |  | → Ведёт на экран: [Школа](../school/schoolHub.md) |
| <a id="study"></a>🎓 Моя учёба `openSchoolUi/home/homeMenu/study` | Учёба студента; кнопка видна, когда есть записи студента. |  | → Ведёт на экран: [🎓 Моя учёба](../learning/studyHub.md) |
| <a id="tasks"></a>📋 На мне `openSchoolUi/home/homeMenu/tasks` | Задачи, которые ждут меня; кнопка с числом задач видна, когда они есть; сервис с ними молчит — без числа. | hint: Задачи, которые ждут тебя | → Ведёт на экран: [📋 На мне](../tasks/myTasks.md) |

## Свойства

- `hint`: Выбери раздел
- `examples`: guest, student, organizer, tasksUnknown, anonymous, nameMissing

### `params`

_Полей нет._

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `name` | string | да | Имя человека для приветствия; пусто — без имени |
| `hasStudy` | boolean | да | Есть ли у человека записи студента |
| `nameMissing` | boolean | да | Имя временное: человек его ещё не указал |
| `hasTasks` | boolean | да | Ждут ли человека задачи; сервис с ними молчит — тоже true: есть ли они, неизвестно |
| `tasksCount` | integer | нет | Сколько задач ждёт человека; нет или неизвестно — поля нет |
