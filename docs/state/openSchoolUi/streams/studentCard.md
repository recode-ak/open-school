<!-- dmg-core docs gen — не править -->

# 🎓 Карточка студента

Вид: Экран (`screen`) · id: `openSchoolUi/streams/studentCard`

Карточка студента в потоке, два входа. «По потоку» (из «Студенты» потока): шапка — сколько студентов, статус потока и разбивка по положению; студенты потока листаются «Пред.» и «След.» в порядке домена, выбывшие скрыты, пока их не показали; есть «Прогресс» (из него — «История шагов»), «Профиль», «Сравнить всех» и «К потоку». «По человеку» (из «Студенчество» профиля): рамка итогов учёбы — учится с какого дня, последнее занятие, дни занятий, ритм по неделям; листаются потоки человека, живые первыми; есть окна «Менторство» и «Авторство», если у человека такие достижения. В обоих: положение, зачисление, выпуск, шаги и проекты, время на шагах, типичное время на шаг, отзывы; «Итог» — тому, кто управляет потоком записи, и не для выбывшего, «Вернуть в поток» — ментору идущего потока и только выбывшему, «Отзывы» — когда отзывы о студенте за поток есть.

Код: `platform/ui/src/streams/view-stream-students/student-card.screen.ts`, `frontend/streams/logic/src/view-stream-students/student-card.scode.ts`, `frontend/streams/chat/src/view-stream-students/student-card.view.ts`

## Связи

- → Перехватывает ошибку: [Нельзя вернуть студента: вернуть можно только того, кто покинул учёбу или перестал учиться](../../open-school/stream/errors.md#student/STUDENT_NOT_ABANDONED), [Студент не найден](../../open-school/stream/errors.md#student/STUDENT_NOT_FOUND)
- → Читает UC: [Курсы](../../open-school/course/listCourses.md), [Сказанное о людях](../../open-school/questionnaires/listPersonAnswers.md) (внешний модуль), [Поток](../../open-school/stream/getStream.md), [Прогресс студентов потока](../../open-school/stream/getStreamProgress.md), [Прогресс студента](../../open-school/stream/getStudentProgress.md), [Учёба человека](../../open-school/stream/getUserStudy.md), [Потоки](../../open-school/stream/listStreams.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Студенты потока](viewStreamStudents.md)
- ← Ведёт на экран: [✅ Пройден](../mentoring/studentOutcome.md#advanced), [🟡 Пройден, но не освоен](../mentoring/studentOutcome.md#notAdvanced), [⬅️ К студенту](../mentoring/studentOutcome.md#toStudent), [❌ Не пройден](../mentoring/studentOutcome.md#unfinished), [🎓 Студенчество](../profile/profile.md#study), [🎓 Студенчество](../profile/profileAuthoring.md#study), [👥 Студенты](../profile/profileMentoring.md#students), [🎓 Студенчество](../profile/profileMentoring.md#study), [👥 Студенты](streamCard.md#students), [⬅️ К студентам](streamCompare.md#toStudents), [След. ▶️](studentCard.md#next), [◀️ Пред.](studentCard.md#prev), [↩️ Вернуть в поток](studentCard.md#reinstate)
- ← Ведёт на экран: [Записали «перестал учиться»](lapseRecorded.md), [Новый студент](studentEnrolled.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 14 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="authoring"></a>✍️ Авторство `openSchoolUi/streams/studentCard/authoring` | Вход Б. Окно «Авторство» того же человека; видно, если он писал курсы. | hint: Что написал человек | → Ведёт на экран: [✍️ Авторство](../profile/profileAuthoring.md) |
| <a id="compare"></a>📋 Сравнить всех `openSchoolUi/streams/studentCard/compare` | Вход А. Таблица всех студентов потока с сортировками. | hint: Сравнить студентов потока | → Ведёт на экран: [📋 Сравнение студентов](streamCompare.md) |
| <a id="hideLeft"></a>🙈 Скрыть выбывших `openSchoolUi/streams/studentCard/hideLeft` | Вход А. Листание без выбывших; если показан выбывший — открывается первый из остальных. | hint: Убрать выбывших из листания |  |
| <a id="mentoring"></a>🧭 Менторство `openSchoolUi/streams/studentCard/mentoring` | Вход Б. Окно «Менторство» того же человека; видно, если он вёл потоки. | hint: Какие потоки вёл человек | → Ведёт на экран: [🧭 Менторство](../profile/profileMentoring.md) |
| <a id="next"></a>След. ▶️ `openSchoolUi/streams/studentCard/next` | Следующая карточка: вход А — студент потока с тем же фильтром, вход Б — следующий поток человека. | hint: Показать следующую карточку | → Ведёт на экран: [🎓 Карточка студента](studentCard.md) |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/streams/studentCard/prev` | Предыдущая карточка: вход А — студент потока с тем же фильтром, вход Б — предыдущий поток человека. | hint: Показать предыдущую карточку | → Ведёт на экран: [🎓 Карточка студента](studentCard.md) |
| <a id="profile"></a>👤 Профиль `openSchoolUi/streams/studentCard/profile` | Вход А. Профиль показанного студента: имя, достижения, связь с ним; видна, когда профиль студента прочитан. | hint: Посмотреть профиль | → Ведёт на экран: [👤 Профиль](../profile/profile.md) |
| <a id="progress"></a>📊 Прогресс `openSchoolUi/streams/studentCard/progress` | Вход А. Прогресс показанного студента; история шагов — из него. | hint: Подробно о прогрессе студента | → Ведёт на экран: [📊 Прогресс студента](../learning/studyProgress.md) |
| <a id="reinstate"></a>↩️ Вернуть в поток `openSchoolUi/streams/studentCard/reinstate` | Возвращает показанного ушедшего студента в идущий поток: он снова учится с прежним прогрессом и получает сообщение; только ментору потока записи, пока поток идёт. После возврата — карточка того же студента. | hint: Студент снова учится с прежним прогрессом и получит сообщение; confirm: Вернуть студента в поток?; confirmDescription: Студент получит сообщение и продолжит с прежним прогрессом | → Вызывает UC: [Вернуть студента в поток](../../open-school/stream/reinstateStudent.md)<br>→ Ведёт на экран: [🎓 Карточка студента](studentCard.md) |
| <a id="result"></a>🎯 Итог `openSchoolUi/streams/studentCard/result` | Поставить итог показанному студенту; только тому, кто управляет потоком записи, и не выбывшему. Вход А: после итога открывается следующий студент. | hint: Поставить итог по модулю | → Ведёт на экран: [🎯 Итог](../mentoring/studentOutcome.md) |
| <a id="reviews"></a>📥 Отзывы `openSchoolUi/streams/studentCard/reviews` | Отзывы о показанном студенте за поток записи в роли студента; видна, когда они есть. | hint: Что пишут о студенте в этом потоке | → Ведёт на экран: [📥 Отзывы](../profile/profileReviews.md) |
| <a id="showLeft"></a>🚪 Показать выбывших `openSchoolUi/streams/studentCard/showLeft` | Вход А. Листание вместе с выбывшими; показанный студент остаётся. | hint: Посмотреть и тех, кто выбыл из потока |  |
| <a id="stream"></a>🔎 Поток `openSchoolUi/streams/studentCard/stream` | Вход Б. Карточка потока показанной записи: статус, даты, ментор. | hint: Открыть поток, в котором учился человек | → Ведёт на экран: [Карточка потока](streamCard.md) |
| <a id="toStream"></a>⬅️ К потоку `openSchoolUi/streams/studentCard/toStream` | Вход А. Возврат в карточку потока. | hint: Вернуться к карточке потока | → Ведёт на экран: [Карточка потока](streamCard.md) |

## Свойства

- `hint`: Как учится студент в потоке
- `examples`: byStreamStudying, byStreamStudyingGuest, byStreamPaused, byStreamIdleSince, byStreamAwaiting, byStreamOutcome, byStreamLeft, byStreamLeftClosed, byStreamSingle, byStreamNoName, byStreamTemporary, byStreamLongest, byStreamWaiting, byStreamAllLeft, byStreamEmpty, withReviews, reviewsSilent, byPerson, byPersonFinished, byPersonLeft, byPersonLeftPauses

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | нет | Идентификатор потока для входа «по потоку»; с `userId` не нужен |
| `userId` | string (uuid) | нет | Идентификатор человека для входа «по человеку»; нет — вход «по потоку» |
| `studentId` | string (uuid) | нет | Идентификатор записи показанного студента; нет — первый по порядку |
| `showLeft` | boolean | нет | Вход «по потоку»: показать выбывших студентов; нет — скрыты |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `entry` | "stream" \| "person" | да | Вход: `stream` — по потоку, `person` — по человеку |
| `streamTitle` | string | нет | Название показанного потока; поток не прочитан — нет |
| `statusLabel` | string | нет | Вход А: статус потока, значок и словами, как в карточке потока |
| `summary` | object (поля — в Def, отпечаток 0d7f) | нет | Вход А: сводка по всему потоку, не по фильтру |
| `canManage` | boolean | да | Человек управляет потоком показанной записи: ментор потока или модератор |
| `canReinstate` | boolean | да | Человек — ментор потока показанной записи и поток идёт: выбывшего можно вернуть |
| `frame` | object (поля — в Def, отпечаток 32f9) | нет | Итоги учёбы человека по всем участиям (вход Б); итогов нет — нет |
| `otherAchievements` | "student" \| "mentor" \| "author"[] | нет | Остальные достижения человека; других нет — нет |
| `student` | object (поля — в Def, отпечаток 84f5) | нет | Показанный студент; нет — студентов нет или все выбывшие скрыты |
| `place` | object (поля — в Def, отпечаток 9942) | нет | Место карточки в показанном списке и её соседи для листания |
