<!-- dmg-core docs gen — не править -->

# Карточка потока

Вид: Экран (`screen`) · id: `openSchoolUi/streams/streamCard`

Поток: описание, ментор с ником-ссылкой (без ника — только имя), старт, студенты, отзывы и действия по правам — «Ментор» (профиль), запись, уход из потока, программа, детали, запуск, завершение, архив и правка (отдельный экран). Недоступное человеку — скрыто: «Записаться» и «Что дальше?» видны, только когда их можно нажать; «Завершить» у вправе завершить видна и тогда, когда завершать рано, — отключена с причиной. Отказ чтения ментора — карточка без него.

Код: `platform/ui/src/streams/view-stream/stream-card.screen.ts`, `frontend/streams/logic/src/view-stream/stream-card.scode.ts`, `frontend/streams/chat/src/view-stream/stream-card.view.ts`

## Связи

- → Перехватывает ошибку: [Внутри дела ещё открыто](../../open-school/projects/errors.md#project/PROJECT_INSIDE_OPEN) (внешний модуль), [Поток пока не завершить: ещё открыты отзывы. Завершить можно, когда их напишут или окна закроются.](../../open-school/stream/errors.md#stream/STREAM_REVIEWS_OPEN), [Нельзя завершить поток: есть студенты без итога или заявки без решения. Сначала поставь итог каждому и реши по заявкам.](../../open-school/stream/errors.md#stream/STREAM_STUDENTS_IN_PROGRESS), [Студент не найден](../../open-school/stream/errors.md#student/STUDENT_NOT_FOUND), [Студент уже не учится в потоке.](../../open-school/stream/errors.md#student/STUDENT_NOT_STUDYING)
- → Читает UC: [Модуль](../../open-school/course/getModule.md), [Факты отзывов скоупа](../../open-school/peer-review/listScopeFacts.md), [Что держит завершение потока](../../open-school/stream/getCompletionHolds.md), [Ссылка в группу студентов](../../open-school/stream/getGroupInvite.md), [Поток](../../open-school/stream/getStream.md), [Кодовое слово потока](../../open-school/stream/getStreamEnrollmentKey.md), [Состав потока](../../open-school/stream/getStreamMembers.md), [Запись студента в потоке](../../open-school/stream/getStudentInStream.md), [Прогресс студента](../../open-school/stream/getStudentProgress.md), [Заявки в поток](../../open-school/stream/listEnrollmentRequests.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Поток](viewStream.md)
- ← Ведёт на экран: [⬅️ К потоку](../learning/streamProgram.md#toStream), [📋 Поток](../learning/studyHub.md#toStream), [📋 Поток](../learning/studyProgress.md#toStream), [Открыть поток](../mentoring/mentorStreams.md#open), [⬅️ К потоку](../peer-review/scopeReviews.md#toStream), [🔎 Поток](../profile/profileMentoring.md#stream), [📋 К потоку](index.md#completableTask/toStream), [⬅️ К потоку](enrollmentRequests.md#toStream), [📋 К потоку](returnRequestConfirm.md#toStream), [📋 К потоку](returnRequestSent.md#toStream), [📋 К потоку](index.md#startDueTask/toStream), [Открыть поток](streamCatalog.md#open), [📝 Создать поток](streamCreate.md#create), [🗑️ Убрать слово](streamEdit.md#clearKey), [✏️ Описание](streamEdit.md#editDescription), [✏️ Кодовое слово](streamEdit.md#editKey), [✏️ Дата старта](streamEdit.md#editStart), [⬅️ К потоку](streamEdit.md#toCard), [📋 К потоку](streamEnroll.md#toStream), [К потоку](streamEnrolled.md#toStream), [📋 К потоку](streamLeft.md#toStream), [К потоку](streamNext.md#toStream), [📋 К потоку](streamNextChosen.md#toStream), [⬅️ К потоку](streamRecords.md#toStream), [🔎 Поток](studentCard.md#stream), [⬅️ К потоку](studentCard.md#toStream), [⬅️ К потоку](studentReports.md#toStream)
- ← Ведёт на экран: [Скоро запишем «перестал учиться»](lapseWarning.md), [Просьба вернуться не принята](returnDeclined.md), [Студент покинул группу](studentGroupLeft.md), [Ты перестал учиться](studentLapsed.md), [Студент покинул учёбу](studentLeft.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 19 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="activate"></a>🚀 Запустить `openSchoolUi/streams/streamCard/activate` | Переводит поток из набора в идущие. | hint: Начать обучение: поток перейдёт из набора в идущие; confirm: 🚀 Запустить поток?; confirmDescription: Набор закроется, студенты получат первый шаг и сообщение, что поток начался. Вернуть поток в набор нельзя. | → Вызывает UC: [Запустить поток](../../open-school/stream/activateStream.md) |
| <a id="archive"></a>📁 В архив `openSchoolUi/streams/streamCard/archive` | Убирает завершённый поток из витрины. | hint: Убрать завершённый поток из витрины; confirm: ⚠️ Отправить поток в архив?; confirmDescription: Поток больше нельзя будет менять, в каталоге он уйдёт в архивные. Материалы студентам останутся. | → Вызывает UC: [Отправить поток в архив](../../open-school/stream/archiveStream.md) |
| <a id="askReturn"></a>📨 Попроситься обратно `openSchoolUi/streams/streamCard/askReturn` | Ушедший из идущего потока просится обратно: экран-подтверждение сторис `requestReturn`. Видна, пока просьба не ждёт решения и поток идёт. | hint: Ментор получит просьбу и решит | → Ведёт на экран: [📨 Попроситься обратно?](returnRequestConfirm.md) |
| <a id="chooseNext"></a>🤔 Что дальше? `openSchoolUi/streams/streamCard/chooseNext` | Выбор выпускника: учиться дальше, повторить модуль или пока не решать. Кнопка видна студенту этого потока при любой своей записи, а до итога недоступна с причиной. | hint: Скажи, что планируешь после потока | → Ведёт на экран: [🤔 Что дальше?](streamNext.md) |
| <a id="complete"></a>✅ Завершить `openSchoolUi/streams/streamCard/complete` | Завершает поток, когда у каждого студента есть итог и заявок без решения нет; пока мешают — видна, но отключена с причиной: кто без итога и сколько заявок. Потом держат отзывы — причина называет, кого ждём и до какого дня. | hint: Закрыть обучение в потоке; confirm: ⚠️ Завершить поток?; confirmDescription: Поток закроется. Перезапустить его нельзя. | → Вызывает UC: [Завершить поток](../../open-school/stream/completeStream.md) |
| <a id="details"></a>📋 Детали `openSchoolUi/streams/streamCard/details` | Цель, результат, правила и дополнительная информация. | hint: Цель, результат и правила потока | → Ведёт на экран: [📋 Детали потока](streamDetails.md) |
| <a id="drop"></a>🚪 Покинуть учёбу `openSchoolUi/streams/streamCard/drop` | Студент сам покидает учёбу в этом потоке; прогресс сохраняется. | hint: Выйти из потока — прогресс останется; confirm: Покинуть учёбу?; confirmDescription: Прогресс сохранится, но ментор больше не будет тебя сопровождать. | → Вызывает UC: [Выйти из потока](../../open-school/stream/dropStudent.md)<br>→ Ведёт на экран: [🚪 Ты покинул учёбу](streamLeft.md) |
| <a id="edit"></a>✏️ Изменить `openSchoolUi/streams/streamCard/edit` | Правка потока: описание (название, место, тексты) и набор (старт и кодовое слово) — на отдельном экране. | hint: Изменить описание, старт или кодовое слово | → Ведёт на экран: [✏️ Изменить поток](streamEdit.md) |
| <a id="enroll"></a>📝 Записаться `openSchoolUi/streams/streamCard/enroll` | Открывает экран записи на поток: кодовое слово, если оно задано, спрашивается там; в идущем потоке запись — заявка, решит ментор. | hint: Записаться на этот поток | → Ведёт на экран: [📝 Запись на поток](streamEnroll.md) |
| <a id="joinGroup"></a>👥 Войти в группу `openSchoolUi/streams/streamCard/joinGroup` | Ссылка школы в группу студентов с заявкой — у своей живой записи; адреса нет — кнопки нет. | link: groupInviteUrl |  |
| <a id="mainMenu"></a>↩️ Главное меню `openSchoolUi/streams/streamCard/mainMenu` | Возврат в главное меню. | hint: Вернуться в главное меню и выбрать другой раздел |  |
| <a id="myStreams"></a>📋 Мои потоки `openSchoolUi/streams/streamCard/myStreams` | Список потоков ментора. | hint: Вернуться к списку своих потоков | → Ведёт на экран: [📋 Мои потоки](../mentoring/mentorStreams.md) |
| <a id="ownReports"></a>📒 Мои записи в polis `openSchoolUi/streams/streamCard/ownReports` | Что школа записала в polis о днях студента и стирание этих записей; у своей записи запущенного потока, в том числе после ухода и итога. | hint: Что записано о твоих днях в polis | → Ведёт на экран: [📒 Мои записи в polis](studentReports.md) |
| <a id="profile"></a>👤 Ментор `openSchoolUi/streams/streamCard/profile` | Профиль ментора потока: имя, достижения, связь с ним; видна, когда профиль ментора прочитан. | hint: Посмотреть профиль | → Ведёт на экран: [👤 Профиль](../profile/profile.md) |
| <a id="program"></a>📖 Программа модуля `openSchoolUi/streams/streamCard/program` | Программа модуля потока: проекты, уроки и шаги. | hint: Посмотри, что учат в этом потоке | → Ведёт на экран: [📖 Программа модуля](../learning/streamProgram.md) |
| <a id="records"></a>📒 Записи в polis `openSchoolUi/streams/streamCard/records` | Что школа записала о потоке в polis и стирание её записей; только ментору потока. | hint: Что записано о потоке в polis | → Ведёт на экран: [📒 Записи в polis](streamRecords.md) |
| <a id="requests"></a>📨 Заявки `openSchoolUi/streams/streamCard/requests` | Список ждущих заявок в идущий поток; видна ментору потока, пока заявки есть, число заявок — в подписи. | hint: Реши, кого пустить в идущий поток | → Ведёт на экран: [📨 Заявки](enrollmentRequests.md) |
| <a id="reviews"></a>💬 Отзывы `openSchoolUi/streams/streamCard/reviews` | Отзывы участников потока. | hint: Что участники потока пишут друг о друге | → Ведёт на экран: [💬 Отзывы потока](../peer-review/scopeReviews.md) |
| <a id="students"></a>👥 Студенты `openSchoolUi/streams/streamCard/students` | Студенты потока: метрики и один студент с листанием, сравнение всех в таблице; видят все. | hint: Кто учится в потоке и как продвигается | → Ведёт на экран: [🎓 Карточка студента](studentCard.md) |

## Свойства

- `hint`: Что за поток, кто ведёт и как записаться
- `examples`: viewer, enrolled, graduate, otherStream, mentor, mentorRequests, organizer, completeBlocked, reviewsAwaited, started, left, lapsed, leftNoProgress, returnPending, returnDeclined, leftClosed, leftEnrolling, noNick, temporary, longDescription

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `title` | string | да | Название потока |  |
| `description` | string | да | Описание потока; обрезку по лимиту делает представление |  |
| `mentor` | object (поля — в Def, отпечаток 5e21) | нет | Ментор потока; профиль не найден — строки нет |  |
| `startDate` | integer | да | Момент старта потока; представление показывает дату и время по зоне места |  |
| `venue` | string | нет | Место встречи: адрес или ссылка; не указано — строки нет |  |
| `studentsCount` | integer | да | Студентов потока: все записи, включая ушедших |  |
| `statusLabel` | string | да | Готовая подпись статуса: значок и словами |  |
| `moduleTitle` | string | нет | Название модуля потока; модуль не читается — строки нет |  |
| `hasReviews` | boolean | да | У потока есть отзывы — доступно «💬 Отзывы» |  |
| `isEnrolling` | boolean | да | Поток в наборе: записаться можно сразу |  |
| `acceptsEntry` | boolean | да | Поток в наборе или идёт: записаться можно, в идущем — заявкой |  |
| `requiresEnrollmentKey` | boolean | да | Запись по кодовому слову: слово у потока задано |  |
| `canManage` | boolean | да | Человек управляет потоком: ментор или модератор |  |
| `canActivate` | boolean | да | Поток можно запустить — доступно «🚀 Запустить» |  |
| `canComplete` | boolean | да | Поток можно завершить — доступно «✅ Завершить» |  |
| `canArchive` | boolean | да | Поток можно отправить в архив — доступно «📁 В архив» |  |
| `canEditDescription` | boolean | да | Человек вправе править тексты потока и поток не в архиве — доступно «✏️ Описание» |  |
| `canEditEnrollment` | boolean | да | Человек вправе править кодовое слово, поток в наборе или идёт — доступно «✏️ Кодовое слово»; дата старта — только в наборе |  |
| `canChooseNext` | boolean | да | У человека завершённая запись этого потока (прошёл или нет) — доступно «🤔 Что дальше?»; имя из задачи, «дальше» тут ни при чём |  |
| `version` | integer | да | Версия потока: форма правки несёт её в `editStream` |  |
| `goal` | string | нет | Цель обучения потока |  |
| `result` | string | нет | Результат обучения потока |  |
| `rules` | string | нет | Правила прохождения потока |  |
| `targetAudience` | string | нет | Целевая аудитория потока |  |
| `additional` | string | нет | Дополнительная информация потока |  |
| `left` | object (поля — в Def, отпечаток 25ed) | нет | Своя ушедшая запись этого потока, поток идёт или закрыт: строки ухода и просьбы вернуться; поток в наборе — поля нет |  |
| `leftInEnrollment` | boolean | нет | Своя запись этого потока — «ушёл», поток в наборе: строка «записаться снова можно, пока идёт набор»; иначе поля нет |  |
| `enrollmentKey` | string | нет | Кодовое слово потока; читает только вправе править, иначе поля нет | чувствительное |
| `activeStudentId` | string (uuid) | нет | Идентификатор живой записи студента в этом потоке |  |
| `groupInviteUrl` | string | нет | Ссылка школы в группу студентов с заявкой; домен её не отдал — поля нет |  |
| `completionBlockers` | object (поля — в Def, отпечаток cb0a) | нет | Кто мешает завершить поток — из `getStream`, только при праве завершить: есть — «✅ Завершить» отключена с причиной |  |
| `completionHolds` | object (поля — в Def, отпечаток 7377) | нет | Что держит полис потока — из `getCompletionHolds`, только когда итог есть у каждого и заявок нет; не прочитано — поля нет |  |
| `memberNames` | object[] (поля — в Def, отпечаток 5ef1) | нет | Имена студентов потока из профилей — только при праве завершить: причина «Поток пока не завершить» и отказ после нажатия называют мешающих по ним; профиля нет — строки нет |  |
| `requestsCount` | integer | нет | Ждущих заявок в идущий поток; есть только у ментора потока и при непустом списке — доступно «📨 Заявки» |  |
| `ownsRecords` | true | нет | Зритель — ментор потока: записи в polis разбирает он |  |
| `hasOwnReports` | true | нет | Зритель учится, учился или закончил в этом потоке, и поток уже шёл: школа пишет о его днях в polis |  |

### `exits`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Открываю главное меню."}]
```

### `notes`

```json
[{"name":"completeBlocked","label":"{reason}","description":"Завершение отказало после нажатия. Пока подтверждали, вернули студента или подали заявку — причина та же, что у отключённой «Завершить», по свежему составу из отказа. Поток держат открытые отзывы или другие дела — причина об этом. Карточка перечитана.","data":{"type":"object","properties":{"reason":{"type":"string","description":"Причина «Поток пока не завершить»: кто без итога (имена или число) и сколько заявок, куда идти; или что держит поток — отзывы, другие дела"}},"required":["reason"],"$schema":"http://json-schema.org/draft-07/schema#"}}]
```
