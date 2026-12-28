<!-- dmg-core docs gen — не править -->

# ✍️ Авторство

Вид: Экран (`screen`) · id: `openSchoolUi/profile/profileAuthoring`

Курсы человека по одной карточке: название, модулей в программе и, по показанному курсу, шагов, проведённых потоков, школ и менторов; «Курс N из M» и листание при нескольких курсах. Курсы читаются обязательно: окно и есть эти данные, отказ — отказ экрана; использование курса читается только для показанной карточки и декоративно, без него остаются название и модули. Остальные участия человека (учёба и потоки ментора) читаются декоративно и дают кнопки других окон. О чём промолчал сервис потоков, сказано строкой «данные не получены». Отзывы о курсе не показываются: направления «студент → автор» пока нет.

Код: `platform/ui/src/profile/shared/profile-authoring.screen.ts`, `frontend/profile/logic/src/shared/profile-authoring.scode.ts`, `frontend/profile/chat/src/shared/profile-authoring.view.ts`

## Связи

- → Читает UC: [Курсы](../../open-school/course/listCourses.md), [Использование курса](../../open-school/stream/getCourseUsage.md), [Учёба человека](../../open-school/stream/getUserStudy.md), [Потоки](../../open-school/stream/listStreams.md)
- ← Включает: [Авторство человека](viewAuthoring.md), [Профиль](viewProfile.md)
- ← Ведёт на экран: [✍️ Авторство](profile.md#authoring), [След. ▶️](profileAuthoring.md#next), [◀️ Пред.](profileAuthoring.md#prev), [✍️ Авторство](profileMentoring.md#authoring), [✍️ Авторство](../streams/studentCard.md#authoring)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 4 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="mentoring"></a>🧭 Менторство `openSchoolUi/profile/profileAuthoring/mentoring` | Окно «Менторство» того же человека; видно, если он вёл потоки. | hint: Какие потоки вёл человек | → Ведёт на экран: [🧭 Менторство](profileMentoring.md) |
| <a id="next"></a>След. ▶️ `openSchoolUi/profile/profileAuthoring/next` | Следующий курс того же автора. | hint: Показать следующий курс | → Ведёт на экран: [✍️ Авторство](profileAuthoring.md) |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/profile/profileAuthoring/prev` | Предыдущий курс того же автора. | hint: Вернуться к предыдущему курсу | → Ведёт на экран: [✍️ Авторство](profileAuthoring.md) |
| <a id="study"></a>🎓 Студенчество `openSchoolUi/profile/profileAuthoring/study` | Карточка студента того же человека (вход по человеку); видно, если он учился. | hint: Где и как человек учился | → Ведёт на экран: [🎓 Карточка студента](../streams/studentCard.md) |

## Свойства

- `hint`: Что написал этот человек
- `examples`: course, single, noUsage, streamsSilent

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userId` | string (uuid) | да | Идентификатор человека, чьё авторство показано |
| `page` | integer | да | Номер карточки окна, с нуля |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `item` | object (поля — в Def, отпечаток 4078) | нет | Показанный курс; курсов нет — нет |
| `index` | integer | да | Фактический номер показанной карточки, с нуля |
| `courses` | integer | да | Курсов автора |
| `otherAchievements` | "student" \| "mentor" \| "author"[] | нет | Остальные достижения человека; других нет — нет |
| `silentKinds` | "student" \| "mentor"[] | нет | Виды участия, о которых сервис не ответил: есть ли они, неизвестно; ответил — нет |
