<!-- dmg-core docs gen — не править -->

# 🧭 Менторство

Вид: Экран (`screen`) · id: `openSchoolUi/profile/profileMentoring`

Потоки, которые вёл человек, по одной карточке, свежие по старту сверху: название, статус, даты, «Студентов» и их разбивка (как в шапке «Студентов»), «Отзывы» по потоку; «Поток N из M» и листание. На каждой карточке — итоги: «Вёл потоков», «Идёт сейчас», «Студентов за все потоки» с разбивкой и «Отзывов о менторе» (ноль — строки нет; потоков больше ста — по ста последним). Кнопки: «📥 Отзывы» — если по потоку есть отзывы; «👥 Студенты» — только тому, кто управляет потоком (ментор потока или модератор); «🔎 Поток» — карточка потока; окна других участий человека. `getUserMentoring` обязательно: отказ — отказ экрана; `getStream` показанного потока декоративно; сервис отзывов не ответил — на месте чисел «[данные не получены]», а не ноль. Остальные участия человека (учёба, курсы) читаются декоративно и дают кнопки других окон.

Код: `platform/ui/src/profile/shared/profile-mentoring.screen.ts`, `frontend/profile/logic/src/shared/profile-mentoring.scode.ts`, `frontend/profile/chat/src/shared/profile-mentoring.view.ts`

## Связи

- → Читает UC: [Курсы](../../open-school/course/listCourses.md), [Сказанное о людях](../../open-school/questionnaires/listPersonAnswers.md) (внешний модуль), [Поток](../../open-school/stream/getStream.md), [Менторство человека](../../open-school/stream/getUserMentoring.md), [Учёба человека](../../open-school/stream/getUserStudy.md)
- ← Включает: [Менторство человека](viewMentoring.md), [Профиль](viewProfile.md)
- ← Ведёт на экран: [🧭 Менторство](profile.md#mentoring), [🧭 Менторство](profileAuthoring.md#mentoring), [След. ▶️](profileMentoring.md#next), [◀️ Пред.](profileMentoring.md#prev), [🧭 Менторство](../streams/studentCard.md#mentoring)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 7 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="authoring"></a>✍️ Авторство `openSchoolUi/profile/profileMentoring/authoring` | Окно «Авторство» того же человека; видно, если он писал курсы. | hint: Что написал человек | → Ведёт на экран: [✍️ Авторство](profileAuthoring.md) |
| <a id="next"></a>След. ▶️ `openSchoolUi/profile/profileMentoring/next` | Следующий поток того же ментора. | hint: Показать более ранний поток | → Ведёт на экран: [🧭 Менторство](profileMentoring.md) |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/profile/profileMentoring/prev` | Предыдущий поток того же ментора. | hint: Вернуться к более свежему потоку | → Ведёт на экран: [🧭 Менторство](profileMentoring.md) |
| <a id="reviews"></a>📥 Отзывы `openSchoolUi/profile/profileMentoring/reviews` | Отзывы студентов о человеке как о менторе в показанном потоке; видно, если они есть. | hint: Что пишут студенты потока | → Ведёт на экран: [📥 Отзывы](profileReviews.md) |
| <a id="stream"></a>🔎 Поток `openSchoolUi/profile/profileMentoring/stream` | Карточка показанного потока. | hint: Открыть поток | → Ведёт на экран: [Карточка потока](../streams/streamCard.md) |
| <a id="students"></a>👥 Студенты `openSchoolUi/profile/profileMentoring/students` | Студенты показанного потока; видно только тому, кто управляет потоком. | hint: Как учатся студенты потока | → Ведёт на экран: [🎓 Карточка студента](../streams/studentCard.md) |
| <a id="study"></a>🎓 Студенчество `openSchoolUi/profile/profileMentoring/study` | Карточка студента того же человека (вход по человеку); видно, если он учился. | hint: Где и как человек учился | → Ведёт на экран: [🎓 Карточка студента](../streams/studentCard.md) |

## Свойства

- `hint`: Какие потоки вёл человек и как они закончились
- `examples`: first, managed, finished, single, reviewsSilent, manyStreams, empty

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userId` | string (uuid) | да | Идентификатор человека, чьё менторство показано |
| `page` | integer | да | Номер карточки окна, с нуля |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `row` | object (поля — в Def, отпечаток b7a3) | нет | Показанный поток; потоков нет — нет |
| `summary` | object (поля — в Def, отпечаток aeb8) | нет | Итоги по всем потокам; потоков нет — нет |
| `index` | integer | да | Фактический номер показанной карточки, с нуля |
| `total` | integer | да | Потоков, которые вёл человек |
| `canManage` | boolean | да | Читатель управляет показанным потоком; потока нет или чтение не удалось — нет |
| `otherAchievements` | "student" \| "mentor" \| "author"[] | нет | Остальные достижения человека; других нет — нет |
