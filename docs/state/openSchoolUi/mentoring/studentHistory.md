<!-- dmg-core docs gen — не править -->

# 📜 История шагов

Вид: Экран (`screen`) · id: `openSchoolUi/mentoring/studentHistory`

История шагов студента потока: место шага («Проект · Урок — шаг k/M»), когда выдан и когда пройден, время на шаг; зачтённый синхронизацией помечен, шаг без места — «убран из программы», непройденный — «ещё не пройден». Свежие сверху. Режимы: по 10 шагов (по умолчанию); по дням — шаги, выданные в день, большой день листается частями по 10; по неделям — сводка по дням недели: сколько шагов выдано, пройдено (из них зачтено синхронизацией) и времени в занятиях. Листание — по шагам, дням или неделям; выбранный режим скрыт. История публична: её видят все, кнопок управления нет. Запись должна быть из потока адреса, иначе — «студент не найден».

Код: `platform/ui/src/mentoring/view-student-history/student-history.screen.ts`, `frontend/mentoring/logic/src/view-student-history/student-history.scode.ts`, `frontend/mentoring/chat/src/view-student-history/student-history.view.ts`

## Связи

- → Читает UC: [Поток](../../open-school/stream/getStream.md), [История шагов студента](../../open-school/stream/getStudentHistory.md), [Прогресс студента](../../open-school/stream/getStudentProgress.md), [Пользователи по списку UUID](../../open-school/user/getUsersByIds.md)
- ← Включает: [История шагов](viewStudentHistory.md)
- ← Ведёт на экран: [📜 История шагов](../learning/studyProgress.md#history)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 7 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="byDay"></a>📅 По дням `openSchoolUi/mentoring/studentHistory/byDay` | Режим «по дням»: шаги, выданные в один день; скрыто, когда режим уже выбран. | hint: Смотреть шаги по дням |  |
| <a id="bySteps"></a>📜 По 10 шагов `openSchoolUi/mentoring/studentHistory/bySteps` | Режим «по 10 шагов»: шаги подряд, свежие сверху; скрыто, когда режим уже выбран. | hint: Смотреть шаги подряд |  |
| <a id="byWeek"></a>🗓️ По неделям `openSchoolUi/mentoring/studentHistory/byWeek` | Режим «по неделям»: сводка недели по дням; скрыто, когда режим уже выбран. | hint: Смотреть сводку по неделям |  |
| <a id="next"></a>След. ▶️ `openSchoolUi/mentoring/studentHistory/next` | Следующая страница режима: более давние шаги, день или неделя. | hint: Показать более давнее |  |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/mentoring/studentHistory/prev` | Предыдущая страница режима: более свежие шаги, день или неделя. | hint: Показать более свежее |  |
| <a id="profile"></a>👤 Профиль `openSchoolUi/mentoring/studentHistory/profile` | Профиль студента, чью историю смотрят; видна, когда профиль прочитан. | hint: Посмотреть профиль | → Ведёт на экран: [👤 Профиль](../profile/profile.md) |
| <a id="toStudent"></a>⬅️ К студенту `openSchoolUi/mentoring/studentHistory/toStudent` | Возврат к прогрессу студента. | hint: Вернуться к прогрессу студента | → Ведёт на экран: [📊 Прогресс студента](../learning/studyProgress.md) |

## Свойства

- `hint`: Когда и какие шаги прошёл студент
- `examples`: full, paged, removed, noName, temporary, empty, day, longDay, week

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока записи |
| `studentId` | string (uuid) | да | Идентификатор записи студента |
| `view` | "day" \| "week" | нет | Режим просмотра: по дням или по неделям; нет — по 10 шагов |
| `page` | integer | нет | Номер страницы режима, с нуля: десяток шагов, часть дня или неделя; нет — первая |

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | да | Название потока |
| `person` | object (поля — в Def) | нет | Студент; профиль не найден — поля нет |
| `steps` | object[] (поля — в Def) | да | Шаги показанной страницы: свежие сверху; в режиме «по неделям» — пусто |
| `view` | "steps" \| "day" \| "week" | да | Показанный режим |
| `day` | object (поля — в Def) | нет | Показанный день; только в режиме «по дням» с шагами |
| `week` | object (поля — в Def) | нет | Показанная неделя сводкой; только в режиме «по неделям» с шагами |
| `page` | integer | да | Фактический номер страницы режима, с нуля |
| `pages` | integer | да | Число страниц режима; не меньше одной |
