<!-- dmg-core docs gen — не править -->

# Состояние приложения

Карта графа: что есть и кто с кем связан. Логики внутри узлов (ветвления, порядок проверок), значений (сроки, лимиты), текстов интерфейса, вызовов вне графа (скрипты) и тестов здесь нет — они в коде, путь — строка «Код:».

Что происходит с человеком по шагам и чем это кончается — начинай с раздела «Процесс»: ход и исходы на странице процесса.

<a id="open-school"></a>
## Платформа школ Open School

Вид: Приложение (`app`) · id: `open-school`

Обучение в потоках по курсам: пользователи, учебный контент, анкеты, желания пройти курс, взаимные проверки и досье студента.

### Состав

| Вид | Узлов |
|---|---|
| Модуль | 14 |
| Агрегат | 34 |
| UC | 236 |
| Реакция на событие | 14 |
| Задание | 28 |
| Доменное правило | 73 |
| Событие | 126 |
| Ошибка | 199 |
| Процесс | 5 |
| Этап процесса | 24 |

### Процесс

| Узел | Описание | Свойства |
|---|---|---|
| [Перестал заниматься](open-school/idle/index.md) `idle` | Помочь продолжить или честно остановиться. |  |
| [Поток ментора](open-school/mentor-stream/index.md) `mentor-stream` | От решения открыть поток до завершения и архива. |  |
| [Отзывы](open-school/review/index.md) `review` | Открыто сказать друг другу, как прошла учёба. |  |
| [Путь студента](open-school/student-path/index.md) `student-path` | От желания учиться до итога модуля и выбора, что дальше. |  |
| [Анкета](open-school/survey/index.md) `survey` | От первого вопроса до заполненной или прерванной анкеты. |  |

### Модуль

| Узел | Описание | Свойства |
|---|---|---|
| [Агент](open-school/agent/index.md) `agent` | Человек спрашивает приложение своими словами: агент читает то, что ему открыто, и отвечает. | suppliedBy: dmg-core |
| [Курсы](open-school/course/index.md) `course` | Курсы, модули, уроки и шаги учебного контента. |  |
| [Досье](open-school/dossier/index.md) `dossier` | Агрегация фактов об учёбе студента (peer-review, sessions, stream) в досье; предъявление — модуль passport. Пока — только схемы навыков (категории, баллы); агрегатов, UC, ER и Job нет. |  |
| [Участник Open School](open-school/member/index.md) `member` | Кто человек в Open School: роли платформы, личка бота и субъект вызова, которого спрашивают права модулей. |  |
| [Взаимные проверки](open-school/peer-review/index.md) `peer-review` | Кампании и рецензии взаимных проверок студентов. |  |
| [Полис (open-polis)](open-school/polis/index.md) (внешний модуль) `polis` | Компания, проект-полис или подразделение: внутри кого стоит, руководитель, организаторы, члены, голос и путь к нему, участники и набор, приложение-хозяин — прочитать и изменить от имени человека, право проверяет open-polis. Завести можно полис внутри другого, а войти в него организатором — из полиса уровнем выше; компанию, что стоит сама, регистрируют и приложение-хозяина меняют только там. |  |
| [Проекты (open-polis)](open-school/projects/index.md) (внешний модуль) `projects` | Проекты компании, вложенные цели и их приёмка: прочитать и изменить от имени человека, право проверяет open-polis. Дело с `ownPolisId` — проект: им управляют организаторы его полиса. Без него — цель: ею управляют организаторы полиса, где она стоит, свою правит и её руководитель; дали ей свой полис — она проект. Стоит цель в «Делах» полиса или в «Текущих» — перемещает организатор. Назван принимающий — принимает, возвращает и закрывает выполненным только он. Задача — поручение человеку в «Текущих» полиса или в его цели: ставит её любой член — исполнителю или списку, из которого берут сами; выполняет исполнитель или отмечает организатор; правит, поручает другим, перемещает и отменяет автор или организатор; целью в «Текущих» её делает организатор. Задачу приложения открывает, меняет и закрывает само приложение, которое ведёт полис, без человека; люди её видят, а дело делают в нём. |  |
| [Анкеты](open-school/questionnaire/index.md) `questionnaire` | Анкеты респондентов: запуск, заполнение, завершение. |  |
| [Анкеты (open-polis)](open-school/questionnaires/index.md) (внешний модуль) `questionnaires` | Спросить нескольких людей об одном поводе: приложение, которое ведёт полис, открывает круг, люди отвечают из него же. Круг кончается последним «Готово», по сроку или по closeRound; тогда приходит весть. Задачи людям открывает и закрывает polis. До конца круга слова видит только сказавший, после — все. |  |
| [Отчётность (open-polis)](open-school/reports/index.md) (внешний модуль) `reports` | Что сделано за день, словами: отчёты к полису или к его цели, поручения, закрытые выполненными, и работа с агентами. Отчёт пишет приложение, которое ведёт полис, или человек о себе; отчёт за неделю — только приложение; правит и стирает только записавший. Раз в день polis собирает итог: что сделано по цели, в полисе и в компании. Читают все: по полису, по цели или по человеку. |  |
| [Потоки](open-school/stream/index.md) `stream` | Потоки обучения по модулям курсов и участие студентов в них. |  |
| [Задачи](open-school/task/index.md) `task` | На мне: задачи школы в polis, которые ждут человека, — список, утренняя сводка и отметки о сказанном. |  |
| [Пользователи](open-school/user/index.md) (внешний модуль) `user` | Кто этот человек: uuid, имя, Telegram, часовой пояс. Ролей и прав здесь нет — их ведёт приложение. |  |
| [Желания](open-school/wish/index.md) `wish` | Желания пользователей пройти курс или модуль: фиксация сразу или после анкеты, отмена и реализация зачислением на поток. |  |

### Свойства

- `scale`: school

### Каталоги

| Модуль | Файлы |
|---|---|
| [Курсы](open-school/course/index.md) | [errors.md](open-school/course/errors.md) 4 |
| [Участник Open School](open-school/member/index.md) | [errors.md](open-school/member/errors.md) 1 |
| [Взаимные проверки](open-school/peer-review/index.md) | [events.md](open-school/peer-review/events.md) 5 · [errors.md](open-school/peer-review/errors.md) 5 |
| [Полис (open-polis)](open-school/polis/index.md) (внешний модуль) | [events.md](open-school/polis/events.md) 25 · [errors.md](open-school/polis/errors.md) 39 |
| [Проекты (open-polis)](open-school/projects/index.md) (внешний модуль) | [events.md](open-school/projects/events.md) 31 · [errors.md](open-school/projects/errors.md) 35 |
| [Анкеты](open-school/questionnaire/index.md) | [events.md](open-school/questionnaire/events.md) 5 · [errors.md](open-school/questionnaire/errors.md) 9 |
| [Анкеты (open-polis)](open-school/questionnaires/index.md) (внешний модуль) | [events.md](open-school/questionnaires/events.md) 1 · [errors.md](open-school/questionnaires/errors.md) 13 |
| [Отчётность (open-polis)](open-school/reports/index.md) (внешний модуль) | [events.md](open-school/reports/events.md) 1 · [errors.md](open-school/reports/errors.md) 14 |
| [Потоки](open-school/stream/index.md) | [events.md](open-school/stream/events.md) 51 · [errors.md](open-school/stream/errors.md) 67 |
| [Задачи](open-school/task/index.md) | [events.md](open-school/task/events.md) 4 |
| [Пользователи](open-school/user/index.md) (внешний модуль) | [errors.md](open-school/user/errors.md) 2 |
| [Желания](open-school/wish/index.md) | [events.md](open-school/wish/events.md) 3 · [errors.md](open-school/wish/errors.md) 10 |

<a id="openSchoolBot"></a>
## Бот платформы

Вид: Приложение UI (`uiApp`) · id: `openSchoolBot`

Приложение UI платформы в беседе Telegram-бота.

### Связи

- → Вход: [Агент](openSchoolUi/agent/agent.md), [Карточка курса](openSchoolUi/courses/courseCard.md), [Главное меню](openSchoolUi/home/homeMenu.md), [🎓 Моя учёба](openSchoolUi/learning/studyHub.md), [📦 Модуль потока](openSchoolUi/streams/streamModulePick.md), [📋 На мне](openSchoolUi/tasks/myTasks.md)
- → Включает: [Спросить агента](openSchoolUi/agent/askAgent.md), [Приглашение на поток](openSchoolUi/courses/answerInvite.md), [Каталог курсов](openSchoolUi/courses/browseCourses.md), [Желание подтверждено](openSchoolUi/courses/wishConfirmed.md), [Желание пройти курс](openSchoolUi/courses/wishCourse.md), [Открылся набор](openSchoolUi/courses/wishInvited.md), [Желание пройти модуль](openSchoolUi/courses/wishModule.md), [Главное меню](openSchoolUi/home/openMenu.md), [Итог дня](openSchoolUi/learning/daySummary.md), [Моя учёба](openSchoolUi/learning/myStudy.md), [К учёбе](openSchoolUi/learning/resumeStudy.md), [Занятие скоро закроется](openSchoolUi/learning/sessionReminder.md), [Занятие закрыто по таймеру](openSchoolUi/learning/sessionTimedOut.md), [Пауза в учёбе](openSchoolUi/learning/takePause.md), [Программа модуля](openSchoolUi/learning/viewProgram.md), [Прогресс студента](openSchoolUi/learning/viewStudentProgress.md), [Ментору напомнили о твоей задаче](openSchoolUi/learning/waitNoticed.md), [Итог недели](openSchoolUi/learning/weekSummary.md), [Мои потоки](openSchoolUi/mentoring/myStreams.md), [Итог студента](openSchoolUi/mentoring/setStudentOutcome.md), [История шагов](openSchoolUi/mentoring/viewStudentHistory.md), [Отзывы потока](openSchoolUi/peer-review/readScopeReviews.md), [Новый отзыв](openSchoolUi/peer-review/reviewReceived.md), [Отзыв переписан](openSchoolUi/peer-review/reviewRewritten.md), [Окно отзывов закрылось](openSchoolUi/peer-review/reviewWindowClosed.md), [Отзывы после потока](openSchoolUi/peer-review/writeFateReviews.md), [Отзыв о подопечном](openSchoolUi/peer-review/writeMenteeReview.md), [Отзывы](openSchoolUi/peer-review/writeReviews.md), [Часовой пояс](openSchoolUi/profile/editProfile.md), [Профиль](openSchoolUi/profile/viewProfile.md), [Заполнение анкеты](openSchoolUi/questionnaire/fillQuestionnaire.md), [Продолжим анкету](openSchoolUi/questionnaire/questionnaireContinue.md), [Приглашение на анкету](openSchoolUi/questionnaire/questionnaireInvited.md), [Знакомство со школой](openSchoolUi/school/exploreSchool.md), [Как работает агент](openSchoolUi/school/howAgentWorks.md), [Ты больше не в группе студентов](openSchoolUi/streams/alumniGroupExcluded.md), [Пора пересмотреть выпускников](openSchoolUi/streams/alumniReviewDue.md), [Каталог потоков](openSchoolUi/streams/browseStreams.md), [Что дальше?](openSchoolUi/streams/chooseNext.md), [Заявка в поток](openSchoolUi/streams/decideEnrollmentRequest.md), [Просьба вернуться](openSchoolUi/streams/decideReturnRequest.md), [Запись на поток](openSchoolUi/streams/enrollInStream.md), [Заявка принята](openSchoolUi/streams/enrollmentApproved.md), [Заявка отклонена](openSchoolUi/streams/enrollmentDeclined.md), [Тебя приняли в группу](openSchoolUi/streams/groupJoinApproved.md), [Заявку в группу не приняли](openSchoolUi/streams/groupJoinDeclined.md), [Заявка в группу ещё ждёт](openSchoolUi/streams/groupJoinRequestLingered.md), [Заявка в группу дошла](openSchoolUi/streams/groupJoinRequestReceived.md), [Тебя исключили из группы](openSchoolUi/streams/groupOutsiderExcluded.md), [Напомнить позже](openSchoolUi/streams/keepStudent.md), [Записали «перестал учиться»](openSchoolUi/streams/lapseRecorded.md), [Студент не занимается — скоро запись](openSchoolUi/streams/lapseReported.md), [Скоро запишем «перестал учиться»](openSchoolUi/streams/lapseWarning.md), [Новый поток](openSchoolUi/streams/newStream.md), [Студент на паузе](openSchoolUi/streams/pauseReported.md), [Попроситься обратно](openSchoolUi/streams/requestReturn.md), [Просьба вернуться не принята](openSchoolUi/streams/returnDeclined.md), [Пересмотр выпускников](openSchoolUi/streams/reviewAlumni.md), [Участники без основания](openSchoolUi/streams/reviewOutsiders.md), [Действие с потоком не состоялось](openSchoolUi/streams/streamActionCancelled.md), [🎓 Поток завершён](openSchoolUi/streams/streamCompleted.md), [Итог дня потока](openSchoolUi/streams/streamDaySummary.md), [🚀 Поток начался](openSchoolUi/streams/streamLaunched.md), [Поток завершён: сообщение в тему](openSchoolUi/streams/streamTopicFinished.md), [Тема потока создана: приветствие](openSchoolUi/streams/streamTopicWelcome.md), [Итог недели потока](openSchoolUi/streams/streamWeekSummary.md), [Действие с записью не состоялось](openSchoolUi/streams/studentActionCancelled.md), [Новый студент](openSchoolUi/streams/studentEnrolled.md), [Студент покинул группу](openSchoolUi/streams/studentGroupLeft.md), [Группу студентов нужно настроить](openSchoolUi/streams/studentGroupSetup.md), [Ментор знает о простое](openSchoolUi/streams/studentKept.md), [Ты перестал учиться](openSchoolUi/streams/studentLapsed.md), [Студент покинул учёбу](openSchoolUi/streams/studentLeft.md), [Возврат в поток](openSchoolUi/streams/studentReinstated.md), [🎓 Итог по модулю](openSchoolUi/streams/studyOutcome.md), [🎓 Итог по модулю изменён](openSchoolUi/streams/studyOutcomeChanged.md), [Ты больше не в группе студентов](openSchoolUi/streams/topicGroupExcluded.md), [Ты больше не в группе студентов](openSchoolUi/streams/topicGroupExcludedOnChoice.md), [⏳ Тема потока скоро удалится](openSchoolUi/streams/topicRemovalSoon.md), [Анкета подавшего заявку](openSchoolUi/streams/viewRequestQuestionnaire.md), [Поток](openSchoolUi/streams/viewStream.md), [Студенты потока](openSchoolUi/streams/viewStreamStudents.md), [📋 Новая задача](openSchoolUi/tasks/newCase.md), [📋 Задачи ждут тебя](openSchoolUi/tasks/tasksReminder.md), [На мне](openSchoolUi/tasks/viewMyTasks.md)
- → Не включает сторис: [Авторство человека](openSchoolUi/profile/viewAuthoring.md), [Менторство человека](openSchoolUi/profile/viewMentoring.md), [Отзывы о человеке](openSchoolUi/profile/viewReviews.md)

### Состав

| Вид | Узлов |
|---|---|
| Мессенджер приложения | 1 |
| Вход беседы | 6 |
| Точка входа | 7 |
| Сигнал сообщества | 4 |
| Реакция сообщества | 7 |

### Мессенджер приложения

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="openSchoolBot/messenger"></a>telegram `openSchoolBot/messenger` | Мессенджер приложения openSchoolBot. | name: telegram; kinds: text; edit: true |  |

### Вход беседы

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="openSchoolBot/enter-agent"></a>Спросить агента `openSchoolBot/enter-agent` | Новый разговор с агентом. | entry: agent | → Открывает экран: [Агент](openSchoolUi/agent/agent.md)<br>← Открывает вход: [Точка входа agent 1](index.md#openSchoolBot/point-agent-1) |
| <a id="openSchoolBot/enter-courses"></a>Курсы `openSchoolBot/enter-courses` | Каталог курсов с начала — ссылка `t.me/<бот>?start=courses`. | entry: courses | → Открывает экран: [Карточка курса](openSchoolUi/courses/courseCard.md)<br>← Открывает вход: [Точка входа courses 1](index.md#openSchoolBot/point-courses-1) |
| <a id="openSchoolBot/enter-newStream"></a>Новый поток `openSchoolBot/enter-newStream` | Мастер нового потока с выбора модуля — кнопка «➕ Создать поток» инструментов ментора. | entry: newStream | → Открывает экран: [📦 Модуль потока](openSchoolUi/streams/streamModulePick.md)<br>← Открывает вход: [Точка входа newStream 1](index.md#openSchoolBot/point-newStream-1) |
| <a id="openSchoolBot/enter-start"></a>Главное меню `openSchoolBot/enter-start` | Главное меню: разделы школы по правам человека | entry: start | → Открывает экран: [Главное меню](openSchoolUi/home/homeMenu.md)<br>← Открывает вход: [Точка входа start 1](index.md#openSchoolBot/point-start-1) |
| <a id="openSchoolBot/enter-study"></a>Моя учёба `openSchoolBot/enter-study` | Хаб учёбы студента: открывается ссылкой `t.me/<бот>?start=study` и командой `/study`. | entry: study | → Открывает экран: [🎓 Моя учёба](openSchoolUi/learning/studyHub.md)<br>← Открывает вход: [Точка входа study 1](index.md#openSchoolBot/point-study-1), [Точка входа study 2](index.md#openSchoolBot/point-study-2) |
| <a id="openSchoolBot/enter-tasks"></a>На мне `openSchoolBot/enter-tasks` | На мне — задачи, которые ждут меня: кнопка меню и команда `/tasks`. | entry: tasks | → Открывает экран: [📋 На мне](openSchoolUi/tasks/myTasks.md)<br>← Открывает вход: [Точка входа tasks 1](index.md#openSchoolBot/point-tasks-1) |

### Точка входа

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="openSchoolBot/point-agent-1"></a>Точка входа agent 1 `openSchoolBot/point-agent-1` | Точка входа 1 на вход agent приложения openSchoolBot. | entry: agent; via: menu; key: agent | → Открывает вход: [Спросить агента](index.md#openSchoolBot/enter-agent) |
| <a id="openSchoolBot/point-courses-1"></a>Точка входа courses 1 `openSchoolBot/point-courses-1` | Точка входа 1 на вход courses приложения openSchoolBot. | entry: courses; via: link; key: courses | → Открывает вход: [Курсы](index.md#openSchoolBot/enter-courses) |
| <a id="openSchoolBot/point-newStream-1"></a>Точка входа newStream 1 `openSchoolBot/point-newStream-1` | Точка входа 1 на вход newStream приложения openSchoolBot. | entry: newStream; via: link; key: newStream | → Открывает вход: [Новый поток](index.md#openSchoolBot/enter-newStream) |
| <a id="openSchoolBot/point-start-1"></a>Точка входа start 1 `openSchoolBot/point-start-1` | Точка входа 1 на вход start приложения openSchoolBot. | entry: start; via: menu; key: start | → Открывает вход: [Главное меню](index.md#openSchoolBot/enter-start) |
| <a id="openSchoolBot/point-study-1"></a>Точка входа study 1 `openSchoolBot/point-study-1` | Точка входа 1 на вход study приложения openSchoolBot. | entry: study; via: link; key: study | → Открывает вход: [Моя учёба](index.md#openSchoolBot/enter-study) |
| <a id="openSchoolBot/point-study-2"></a>Точка входа study 2 `openSchoolBot/point-study-2` | Точка входа 2 на вход study приложения openSchoolBot. | entry: study; via: menu; key: study | → Открывает вход: [Моя учёба](index.md#openSchoolBot/enter-study) |
| <a id="openSchoolBot/point-tasks-1"></a>Точка входа tasks 1 `openSchoolBot/point-tasks-1` | Точка входа 1 на вход tasks приложения openSchoolBot. | entry: tasks; via: menu; key: tasks | → Открывает вход: [На мне](index.md#openSchoolBot/enter-tasks) |

### Сигнал сообщества

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="openSchoolBot/signal-studentJoinRequested"></a>Заявка на вступление в группу студентов `openSchoolBot/signal-studentJoinRequested` | Заявка в группу студентов: с основанием бот одобряет её сам, без основания — организаторам уходит заявка на решение. | signal: requested | → Вызывает UC: [Заявка на вход в группу студентов](open-school/stream/requestGroupJoin.md) |
| <a id="openSchoolBot/signal-studentJoined"></a>Участник вступил в группу студентов `openSchoolBot/signal-studentJoined` | Вступление в группу студентов: с основанием — тишина, без основания и без решения организатора — уведомление организаторам об участнике без основания. | signal: joined | → Вызывает UC: [Принять вступление в группу студентов](open-school/stream/acceptGroupJoin.md) |
| <a id="openSchoolBot/signal-studentLeft"></a>Участник вышел из группы студентов `openSchoolBot/signal-studentLeft` | Уход из группы студентов: у живой записи студента публикуется событие для ментора его потока. | signal: left | → Вызывает UC: [Принять уход из группы студентов](open-school/stream/acceptGroupLeave.md) |
| <a id="openSchoolBot/signal-studentOutsiderLeft"></a>Участник без основания вышел из группы студентов `openSchoolBot/signal-studentOutsiderLeft` | Уход из группы студентов: вышедшего убирают из списка «Участников без основания», задача о нём уходит из «На мне» организаторов. | signal: left | → Вызывает UC: [Принять выход из группы студентов](open-school/stream/acceptOutsiderLeave.md) |

### Реакция сообщества

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="openSchoolBot/reaction-alumniRemovalExclusion"></a>Исключить выпускника после «Убрать» `openSchoolBot/reaction-alumniRemovalExclusion` | Организатор убрал выпускника при пересмотре — если у человека не осталось оснований, его исключают из группы студентов. У человека с двумя записями-выпускниками событие на каждую, а цель исключения даёт одна — убранная последней (П-7); сообщение о выводе пишет уведомление `alumniGroupExcluded`, не эта реакция. Сбой Telegram — недоставка, команда домена остаётся выполненной. | operation: exclude | → Уведомляется событием: [Выпускника убрали из группы студентов](open-school/stream/events.md#student/alumniRemoved)<br>→ Читает UC: [Кого исключить из группы студентов](open-school/stream/listGroupExclusions.md) |
| <a id="openSchoolBot/reaction-groupJoinApproval"></a>Одобрить заявку в группу студентов `openSchoolBot/reaction-groupJoinApproval` | Заявка одобрена по основанию или организатором — бот одобряет заявку в Telegram. Сбой Telegram — недоставка, команда домена остаётся выполненной. | operation: approve | → Уведомляется событием: [Заявка на вход одобрена](open-school/stream/events.md#group-participant/joinApproved)<br>→ Читает UC: [Кого пустить в группу по одобренной заявке](open-school/stream/listJoinApprovals.md) |
| <a id="openSchoolBot/reaction-groupJoinDecline"></a>Отклонить заявку в группу студентов `openSchoolBot/reaction-groupJoinDecline` | Организатор отклонил заявку — бот отклоняет её в Telegram; причину и слово организатора человеку пишет уведомление `groupJoinDeclined`, не эта реакция. Сбой Telegram — недоставка, команда домена остаётся выполненной. | operation: decline | → Уведомляется событием: [Заявка на вход отклонена](open-school/stream/events.md#group-participant/joinDeclined)<br>→ Читает UC: [Кого убрать из ожидающих по отклонённой заявке](open-school/stream/listJoinDeclines.md) |
| <a id="openSchoolBot/reaction-outsiderExclusion"></a>Исключить участника без основания из группы студентов `openSchoolBot/reaction-outsiderExclusion` | Организатор исключил участника без основания — бот исключает его из группы студентов; причину и путь назад человеку пишет уведомление `groupOutsiderExcluded`, не эта реакция. Сбой Telegram — недоставка, команда домена остаётся выполненной. | operation: exclude | → Уведомляется событием: [Посторонний исключён из группы студентов](open-school/stream/events.md#group-participant/outsiderExcluded)<br>→ Читает UC: [Кого вывести из группы по исключению постороннего](open-school/stream/listOutsiderExclusions.md) |
| <a id="openSchoolBot/reaction-studentExclusion"></a>Исключить ушедшего из группы студентов `openSchoolBot/reaction-studentExclusion` | Студент ушёл с потока любым путём — его исключают из группы студентов школы, только если оснований остаться у него нет. | operation: exclude | → Уведомляется событием: [Студент ушёл с учёбы](open-school/stream/events.md#student/abandoned)<br>→ Читает UC: [Кого исключить из группы студентов](open-school/stream/listGroupExclusions.md) |
| <a id="openSchoolBot/reaction-studentPreferenceExclusion"></a>Пересчитать группу после смены выбора «что дальше» `openSchoolBot/reaction-studentPreferenceExclusion` | Выбор выпускника изменился — основания членства пересчитываются, и если их больше нет, его исключают из группы студентов школы. | operation: exclude | → Уведомляется событием: [Студент выбрал, что дальше](open-school/stream/events.md#student/nextPreferenceChosen)<br>→ Читает UC: [Кого исключить из группы студентов](open-school/stream/listGroupExclusions.md) |
| <a id="openSchoolBot/reaction-topicRemovalExclusion"></a>Исключить выпускников после удаления темы потока `openSchoolBot/reaction-topicRemovalExclusion` | Тема завершённого потока удалена — выпускников потока, у которых не осталось оснований, исключают из группы студентов. Сбой Telegram — недоставка, команда домена остаётся выполненной. | operation: exclude | → Уведомляется событием: [Тема потока удалена](open-school/stream/events.md#stream/topicRemoved)<br>→ Читает UC: [Кого исключить после удаления темы потока](open-school/stream/listStreamGroupExclusions.md) |

### Свойства

- `set`: openSchoolUi
- `channel`: dmg-ui-dialog
- `roots`: openSchoolUi/home/openMenu, openSchoolUi/courses/answerInvite, openSchoolUi/streams/reviewOutsiders, openSchoolUi/streams/viewRequestQuestionnaire, openSchoolUi/streams/keepStudent, openSchoolUi/streams/reviewAlumni, openSchoolUi/peer-review/writeMenteeReview, openSchoolUi/peer-review/writeFateReviews, openSchoolUi/school/howAgentWorks

#### `entries`

```json
[{"name":"start","label":"Главное меню","description":"Главное меню: разделы школы по правам человека","screen":"openSchoolUi/home/homeMenu","params":{}},{"name":"newStream","label":"Новый поток","description":"Мастер нового потока с выбора модуля — кнопка «➕ Создать поток» инструментов ментора.","screen":"openSchoolUi/streams/streamModulePick","params":{}},{"name":"courses","label":"Курсы","description":"Каталог курсов с начала — ссылка `t.me/<бот>?start=courses`.","screen":"openSchoolUi/courses/courseCard","params":{}},{"name":"study","label":"Моя учёба","description":"Хаб учёбы студента: открывается ссылкой `t.me/<бот>?start=study` и командой `/study`.","screen":"openSchoolUi/learning/studyHub","params":{}},{"name":"tasks","label":"На мне","description":"На мне — задачи, которые ждут меня: кнопка меню и команда `/tasks`.","screen":"openSchoolUi/tasks/myTasks","params":{}},{"name":"agent","label":"Спросить агента","description":"Новый разговор с агентом.","screen":"openSchoolUi/agent/agent","params":{"fresh":true},"text":true}]
```

<a id="openSchoolUi"></a>
## UI платформы

Вид: Набор UI (`uiSet`) · id: `openSchoolUi`

Набор UI-модулей поверх доменного приложения платформы.

### Состав

| Вид | Узлов |
|---|---|
| Сторис | 40 |
| Экран | 62 |
| Уведомление | 48 |
| Действие экрана | 272 |
| Действие уведомления | 8 |
| Место | 1 |
| Вклад | 12 |
| Вариант вклада | 25 |
| UI-модуль | 11 |

### UI-модуль

| Узел | Описание | Свойства |
|---|---|---|
| [Агент](openSchoolUi/agent/index.md) `agent` | Разговор с агентом приложения. | suppliedBy: dmg-ui |
| [Курсы](openSchoolUi/courses/index.md) `courses` | Каталог курсов по уровням, желание пройти курс или модуль, анкета и отмена, приглашение на поток и уведомления о желаниях. | section: true |
| [Главное меню](openSchoolUi/home/index.md) `home` | Домашний экран приложения: приветствие и двери в разделы школы по правам человека. | section: true |
| [Моя учёба](openSchoolUi/learning/index.md) `learning` | Программа модуля для любого читателя и учёба студента: проекты, уроки и шаги. |  |
| [Менторинг](openSchoolUi/mentoring/index.md) `mentoring` | Рабочее место ментора: его потоки списком, итог студента, история шагов студента. |  |
| [Отзывы](openSchoolUi/peer-review/index.md) `peer-review` | Отзывы студентов и менторов: написание и чтение отзывов, задачи отзывов в «На мне». |  |
| [Профиль](openSchoolUi/profile/index.md) `profile` | Карточка человека — своя и чужая: имя, ник, достижения, потоки, отзывы и связь; своё имя и часовой пояс. |  |
| [Анкета](openSchoolUi/questionnaire/index.md) `questionnaire` | Анкета респондента: приглашение, вопросы, итог, напоминания. |  |
| [Школа](openSchoolUi/school/index.md) `school` | Визитная карточка школы: контакты, отзывы о менторах, сообщество и рассказ об агенте. | section: true |
| [Потоки](openSchoolUi/streams/index.md) `streams` | Потоки школы по статусам, карточка потока с записью и менторскими действиями, детали потока, заявки в идущий поток. | section: true |
| [На мне](openSchoolUi/tasks/index.md) `tasks` | Задачи, которые ждут меня: карточки по одной, давние первыми, с действием прямо на карточке. |  |

### Свойства

- `app`: open-school
