<!-- dmg-core docs gen — не править -->

# Главное меню

Вид: Экран (`screen`) · id: `openSchoolUi/home/homeMenu`

Приветствие и разделы школы: «Школа», «Курсы» и «Профиль» видны всем, «Моя учёба» — студенту, «Мои задачи» с числом дел — тому, чьего решения ждут дела, «Менторинг» — ментору школы и админу; имя временное — просьба вписать его в профиле; «Помощь» показывает или скрывает, как со мной работать: кнопки, ввод, команды, уведомления.

Код: `platform/ui/src/home/open-menu/home-menu.screen.ts`, `frontend/home/logic/src/open-menu/home-menu.scode.ts`, `frontend/home/chat/src/open-menu/home-menu.view.ts`

## Связи

- → Читает UC: [Мои записи](../../open-school/stream/listOwnStudents.md), [Мои задачи](../../open-school/task/listMyTasks.md)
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
| <a id="mentoring"></a>🛠️ Менторинг `openSchoolUi/home/homeMenu/mentoring` | Потоки ментора; кнопка видна ментору школы и админу. |  | → Ведёт на экран: [📋 Мои потоки](../mentoring/mentorStreams.md) |
| <a id="profile"></a>👤 Профиль `openSchoolUi/home/homeMenu/profile` | Свой профиль: имя, достижения, потоки, настройки. | hint: Твоё имя, достижения и настройки — так тебя видят другие | → Ведёт на экран: [👤 Профиль](../profile/profile.md) |
| <a id="school"></a>🏫 Школа `openSchoolUi/home/homeMenu/school` | Визитная карточка школы: кто мы, где учим, отзывы. |  | → Ведёт на экран: [Школа](../school/schoolHub.md) |
| <a id="study"></a>🎓 Моя учёба `openSchoolUi/home/homeMenu/study` | Учёба студента; кнопка видна, когда есть записи студента. |  | → Ведёт на экран: [🎓 Моя учёба](../learning/studyHub.md) |
| <a id="tasks"></a>📋 Мои задачи `openSchoolUi/home/homeMenu/tasks` | Дела, которые ждут меня; кнопка с числом дел видна, когда они есть. | hint: Дела, которые ждут тебя | → Ведёт на экран: [📋 Мои задачи](../tasks/myTasks.md) |

## Свойства

- `hint`: Выбери раздел
- `examples`: guest, student, helpOpen, organizer, anonymous, nameMissing

### `params`

_Полей нет._

### `state`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `help` | boolean | да | Показан ли под приветствием блок «как со мной работать» |

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `name` | string | да | Имя человека для приветствия; пусто — без имени |
| `hasStudy` | boolean | да | Есть ли у человека записи студента |
| `nameMissing` | boolean | да | Имя временное: человек его ещё не указал |
| `tasksCount` | integer | нет | Открытых дел, которые ждут решения человека; нет или чтение отказало — поля нет |

### `locals`

```json
[{"name":"help","label":"❓ Помощь","description":"Показывает или скрывает под приветствием, как со мной работать: кнопки, ввод, команды, уведомления.","hint":"Подсказки: кнопки, ввод, команды, уведомления — показать и скрыть"}]
```
