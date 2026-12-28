# Долг кода (`C-DEBT-<n>`)

**Назначение:** открытые временные нарушения целевой архитектуры в коде open-school. Правила и формат — лист «Очереди» основы (`node_modules/dmg-core/docs/product/queues.md`), своё школы — [README.md](./README.md) §1–2; проверка — `bun run arch:check`.

**Серия:** `C-DEBT-<n>`

**Последний выданный ID:** C-DEBT-132

---

### C-DEBT-46: прямое чтение `manifest.json` менторских файлов в обход API
- **Место:** `scripts/list-lessons.ts`, `scripts/distribute-mentor.ts`
- **Признак:** `manifest\.json`
- **Корень:** `scripts/**`
- **Причина:** менторские шаги не добавлены в уроки через API (`mentorStepIds`), поэтому скрипты читают `mentor-files/manifest.json` с диска.
- **Триггер:** менторские шаги добавляются в уроки через API (`mentorStepIds`) — работа из [docs/roadmap/stages.md](../stages.md) (Нурболат, 2026-11-12)
- **Критерий снятия:** скрипты получают менторские файлы через `get-step` (`kind: 'file'`) по `mentorStepIds`, чтений `manifest.json` с диска нет

### C-DEBT-50: правило «курс модуля» — две ветки по статусу и порядок файла
- **Место:** `platform/domain/src/course/module-courses.dqs.ts` — `firstIncluding` (любой статус) и `firstPublishedIncluding` (опубликованный), выбор первого курса в порядке файла, стартовый модуль — по одному курсу
- **Признак:** `^\s+first(Published)?Including\(`
- **Корень:** `platform/domain/src/course/**`
- **Причина:** поведение v0.2.6 сохранено: UC курса выбирают курс модуля по разным правилам, `getCoursesStartingWithModule` смотрит место модуля в одном курсе, а не в кандидате; расходится только при двух и более курсах с общим модулем (в данных курс один). Единое правило зависит от архивации курсов и истории модулей. Описания Def `getSameModules` (`platform/domain/src/course/course/uc/get-same-modules.uc.ts:17`), `getCoursesIncludingModule` (`platform/domain/src/course/course/uc/get-courses-including-module.uc.ts:18`) и `getCoursesStartingWithModule` (`platform/domain/src/course/course/uc/get-courses-starting-with-module.uc.ts:18`) обещают совпадение «в том числе исторически», а код сверяет по текущим id (`backend/course/src/course/uc/get-same-modules.uc.ts:30`, `platform/domain/src/course/course/course.ar.ts:105`); разрыв записан в [content-management.md](../content-management.md), «История замены модуля».
- **Погашает:** инициатива «Контент» ([stages.md](../stages.md)) — [content-management.md](../content-management.md), «История замены модуля»
- **Критерий снятия:** одно правило выбора курса модуля, `getCoursesStartingWithModule` — по кандидату; методов `firstIncluding`/`firstPublishedIncluding` нет

### C-DEBT-59: данные школы U7 — в коде сборки
- **Место:**
  - `runners/assembly/src/school/*.ts` — `U7_SCHOOL_STATIC` (название, зона, описание, адрес, телефон, менторы и организаторы школы U7, срок жизни темы потока, срок пересмотра выпускников, основание номера потока `streamNumberBase`), фабрика `createSchool` и `TEST_SCHOOL` поверх неё, `SchoolRoster`, реэкспорт и тест
  - `runners/assembly/src/index.ts` — экспорт `U7_SCHOOL_STATIC` из корня сборки: зону школы читают скрипты
  - `scripts/polis-past.ts` — основание номера прежних потоков, временно (D-DEBT-64)
  - `scripts/lapse-preview.ts` — зона школы для дат в выводе
  - `scripts/pause-preview.ts` — то же, и день паузы по зоне школы
  - `scripts/stream-signals.ts` — зона школы для дня «пора запустить поток»
- **Признак:** `\bU7_SCHOOL_STATIC\b`
- **Причина:** школа на платформе одна (U7, Уральск); её сведения — константа кода, из окружения приходят только группы Telegram (`OpenSchoolAppEnv`). Менторы и организаторы — тоже код: с трека `streams-group-wizard` (2026-12-02) они источник прав ментора (выжимка «роль в школе» в субъекте, `platform/domain/docs/school.md` §6), правка списка — релиз. Правка адреса или телефона — релиз и выкатка; вторая школа не помещается: `OpenSchoolApp` строит одну `School`, а `U7_SCHOOL_ID` — `schoolId` потоков в данных. `TEST_SCHOOL` (тесты и вход графа) собран той же фабрикой поверх данных U7.
- **Триггер:** вторая школа на платформе или правка сведений школы (адрес, контакты, менторы, описание) без релиза
- **Критерий снятия:** сведения школы приходят в сборку из конфигурации или хранилища (у каждой школы свои), `U7_SCHOOL_STATIC` в коде нет; `TEST_SCHOOL` — фикстура тестового входа, а не данные U7

### C-DEBT-73: схема места листания — три копии
- **Место:**
  - `platform/ui/src/courses/shared/browse-data.ts` — `PlaceFields`
  - `platform/ui/src/learning/shared/program-data.ts` — `ProgramPlace`
  - `platform/ui/src/streams/view-stream-students/student-card.screen.ts` — `place` карточки студента; позиция и соседи в данных экрана описаны трижды
- **Признак:** `export const PlaceFields = |export const ProgramPlace = |^    place: v\.optional\(`
- **Корень:** `platform/ui/src/**`
- **Причина:** найдено ревью Ф4б трека `mentoring-dmg-ui` (2026-12-07): листание (`ListPlace`, `PlaceData` в `frontend/app`) общее, а схема места в описании экрана — своя у каждого модуля UI. Вынос — общая схема рядом с описанием набора — `platform/ui/src/shared` (будет) — и правка трёх экранов со снимками, вне объёма фазы.
- **Триггер:** четвёртый экран с листанием карточек
- **Критерий снятия:** одна схема места, три экрана берут её; признака нет


### C-DEBT-74: правило «ментор школы или модератор» — копия в UI
- **Место:** `frontend/home/logic/src/open-menu/home-menu.scode.ts` — доступность двери «🛠️ Менторинг» по `subject.isSchoolMentor() || subject.isModerator()`
- **Признак:** `\.isSchoolMentor\(\)`
- **Корень:** `frontend/home/**/src/**`
- **Причина:** трек `main-menu-dmg-ui`, Ф2 (2026-12-07): готового правила «ментор школы или модератор» в домене нет (`StreamPolicy.rules.canCreate` — только ментор школы, модератор не создаёт); узкий `HomeSubject` повторяет прежний `MentorBridgeController`. Копия правила в UI — против D-UI-98; скрытие кнопки — показ, защита остаётся в UC (D-UI-29).
- **Триггер:** следующая правка прав менторинга в домене
- **Критерий снятия:** дверь по `Availability.policy` (правило домена «доступ к менторингу»), `access` у сторис `myStreams`; признака нет

### C-DEBT-78: вход графа проверок архитектуры — второй источник рядом с `graph.app`
- **Место:** `scripts/domain-arch.ts` — `graphEntry` и импорт `OpenSchoolGraph` заданы путём `scripts/open-school.graph.ts`, а не секцией `graph.app` `.dmg/config.json`
- **Признак:** `scripts/open-school\.graph\.ts`
- **Корень:** `scripts/domain-arch.ts`
- **Причина:** трек `graph-queries_20261208` (2026-12-08): `dmg-core` 0.17.0 ввёл `graph.app` для `graph`, `docs gen` и запросов (D-123), а `ArchApp` (D-97) вход графа по-прежнему получает от проекта; общего чтения конфига для `arch:check` в пакете нет. Пути сейчас совпадают.
- **Триггер:** перенос входа графа или второй вход (приложение UI отдельно); вариант — `ArchApp` берёт вход из `graph.app` в `dmg-core`
- **Критерий снятия:** вход графа проверок архитектуры — из `graph.app`; признака в Месте нет
- **Платформа:** работа пакета — заявкой через трек `dmg-core` (2026-12-12); в open-school до приёма заявки пакетом

### C-DEBT-80: JSON-репозиторий записей студентов разбирает весь файл на каждое чтение
- **Место:** `backend/stream/src/infra/student.json-repo.ts` — `rows()`: каждое чтение (`findByUser`, `findByStream`, `findById`, …) и каждая запись читают `students.json` и разбирают valibot все записи; тот же приём в остальных JSON-репозиториях (`backend/*/src/infra`, 16 файлов), но заметен только здесь
- **Признак:** `v\.parse\(Rows, raw\)`
- **Корень:** `backend/stream/src/infra/student.json-repo.ts`
- **Причина:** замер Ф2 трека `my-profile_20261209` (`summary.md` трека, «Замеры»): ~75% времени чтения — разбор valibot всех записей, ~25% — `JSON.parse`. `getUserStudy` (окно «🎓 Учёба», карточка профиля) на 5 000 записей — ~400 мс, на 20 000 — ~1,4–2 с; `getUserMentoring` после `findByStreams` — один разбор плюс `StudentAr.restore` всех R записей потоков ментора и `UserMentoringDqs.participants()` с обходом O(S×R) (S — потоки ментора; разбор Ф9, бриф `achievements` трека): на 5 000 записей при R = 210 — ~0,5 с, при R = 2 100 — 1,0–1,5 с; `streams.findAll` со снимками контента не узкое место (100 потоков × 27 КБ — ~70 мс). Прод (2026-12-09): 104 записи, 1,9 МБ — `getUserMentoring` ~50–120 мс, зовётся только окном «Менторство»; дешёвая правка `participants()` (один проход с группировкой по `streamId`) — вместе со снятием.
- **Триггер:** `students.json` больше ~3 000 записей или 20 МБ; жалоба на задержку карточки профиля
- **Критерий снятия:** чтение записей человека или потока не разбирает весь файл (индекс, кэш или БД); замер `getUserStudy` и `getUserMentoring` (10×30 и ментор с ~2 000 записей) на 5 000 записей — p95 ≤ 300 мс (Ф2 после `findByStreams`: 431 мс и 1,7 с)

### C-DEBT-84: второй формат человека `GroupPerson` рядом с именем человека
- **Место:** `frontend/streams/chat/src/student-group/group-person.ts` — «Имя (@ник)» для `groupOutsiders` и уведомлений группы: ник в скобках и без ссылки, рядом с именем и строкой ника `ContactLinks` других экранов
- **Признак:** `class GroupPerson`
- **Корень:** `frontend/streams/chat/src/student-group/group-person.ts`
- **Причина:** трек `my-profile_20261209`, Ф11: входы в профиль первой очереди не включали состав группы и уведомления.
- **Триггер:** вторая очередь входов в профиль ([my-profile.md](../my-profile.md) § 2)
- **Критерий снятия:** люди группы — `person.name` и `ContactLinks`; класса нет

### C-DEBT-85: второй счёт недели — `HistoryCalendar.mondayOf`
- **Место:** `frontend/mentoring/logic/src/view-student-history/history-calendar.ts` — понедельник недели по зоне человека рядом с `SchoolDay.weekNumber` домена (номер недели по зоне школы)
- **Признак:** `mondayOf`
- **Корень:** `frontend/*/logic/src/**/*.ts`
- **Причина:** трек `my-profile_20261209`, Ф11 (Р-8 брифа `profile-entries`): операции разные (даты недели по зоне человека и номер недели по зоне школы), `SchoolDay` не в `contract`; свести можно, только если домен отдаст начало недели по зоне.
- **Триггер:** третье место счёта недели или `weekStartOf(day)` в контракте `stream`
- **Критерий снятия:** неделя считается в одном месте; признака в Месте нет

### C-DEBT-91: задачи — закрытые не уходят, главное меню читает весь файл
- **Место:** `backend/task/src/infra/task.json-repo.ts` — `rows()`: каждое чтение (`listMyTasks` при каждом открытии главного меню у любого человека, `openTasks`, `closeTasks`, `syncTasks` заданий сверки потоков, анкет и отзывов при старте и раз в сутки) читает `task/tasks.json` и разбирает valibot все записи, закрытые задачи из файла не удаляются никогда
- **Признак:** `v\.parse\(Rows, raw\)`
- **Корень:** `backend/task/src/infra/task.json-repo.ts`
- **Причина:** ревью Ф1 работы `work/archive/2026-12-11-tasks-organizer` (находка 6): файл растёт на «организаторы × решённые задачи», а чтение главного экрана растёт вместе с ним. С Т2 карты [tasks](../../../work/maps/tasks.md) — ещё одна запись на каждую начатую обычную анкету (задача «Завершить анкету» её респондента; закрытая реакцией или сверкой остаётся в файле). Закрытые задачи держим: исход задачи нужен будущему «кто и когда решил» ([DISC-OS-39](../discussion.md)); срок хранения не решён. **Решено в Т2** (до выпуска вида анкеты): хранение не меняем — рост на анкету до порога размера далёк, отдельное хранение закрытых сейчас — затраты без нагрузки. Тот же приём, что в C-DEBT-80. С Т2 анкета по простою не закрывается: задача «Завершить анкету» и анкета в работе уходят только завершением или «Прервать», поэтому растут и открытые задачи, и выборки — суточная сверка анкет отдаёт все анкеты в работе, обход напоминаний `remindIdleQuestionnaires` раз в 5 минут разбирает весь файл анкет, в том числе анкеты, которым больше нечего слать (итог против плана Т2, заметка 6 — `work/2026-12-12-tasks-questionnaire/reviews/architecture.md` (git `aff17108a`)). С Т3 — задачи ментора и студента о простое, итоге и заявке в поток и две задачи на окно отзывов (ментору и субъекту); хранение снова не меняли.
- **Триггер:** `task/tasks.json` больше ~2 000 записей или 1 МБ; жалоба на задержку главного меню. Постоянного датчика у порога нет, лог сверки пишется только при изменениях. Замер — проверкой выпуска с Т3 ([release-check.md](../../guides/testing/release-check.md), «Не проверено на проде»): размер `task/tasks.json` и открытые задачи по видам после первой сверки, только чтение, data-keeper; следующий выпуск с новым видом задачи — та же строка
- **Критерий снятия:** открытые задачи человека читаются без разбора всего файла (индекс открытых, отдельное хранение закрытых или срок хранения закрытых с чисткой сверками владельцев — `sync-organizer-tasks`, `sync-questionnaire-tasks`, `sync-student-tasks`, `sync-review-tasks`); признака в Месте нет

### C-DEBT-110: пути машины автора в `video-summarizer`
- **Место:** `authoring/video-summarizer/src/*.ts` — каталоги видео модуля 1 заданы абсолютными путями домашнего каталога автора (вывод — уже от каталога пакета)
- **Признак:** `'/home/[a-z]+/`
- **Причина:** разовый инструмент суммаризации видео одного модуля (`split-config.ts` — разметка конкретных роликов); проект от машины не зависит, но переделка под параметры без нового запуска — работа впустую (найдено работой `work/archive/2026-12-12-legacy-tails/work.md`)
- **Триггер:** следующий запуск `video-summarizer` — на другом материале или на другой машине
- **Критерий снятия:** каталоги видео — из аргументов или окружения, признака нет

### C-DEBT-112: комментарии и описания Def говорят то, чего в коде нет
- **Место:**
  - `platform/domain/src/questionnaire/questionnaire/likert/likert-question.ts` — «полная валидация словаря — в модуле peer-review»: схемы словаря навыков — в `dossier`, проверки ответа по словарю нет нигде
  - `platform/domain/src/wish/wish/er/confirm-wish.er.ts` — JSDoc называет метод `questionnaireTarget`, его нет: цель анкеты — `WishQuestionnaireOwner.parse(…).target()`
  - `platform/ui/src/learning/view-program/view-program.story.ts` — JSDoc, описание и `goal`: из программы студент входит в занятие; переходов в `studyStep` нет с ручной проверки 0.10.0 (P2)
  - `platform/ui/src/peer-review/read-scope-reviews/scope-reviews.screen.ts` — JSDoc: выход «К потоку» принимает мост старого механизма — моста нет (D-OS-14), «К потоку» — действие `toStream`; и код экрана S07
  - `platform/ui/src/streams/new-stream/stream-module-pick.screen.ts` — JSDoc: выход «Мои потоки» принимает мост старого механизма — моста нет, выход — действие `myStreams` на хаб ментора
  - `platform/ui/src/learning/shared/program-lesson.screen.ts` — описание экрана: остальным читателям — «только заголовки»; гость видит названия проекта и урока из снимка, а шаги урока — «Шаг N» без названия и тела (пример `guest` того же экрана, правило `canReadContent` в `stream.policy.ts`)
  - `platform/ui/src/streams/new-stream/new-stream.story.ts` — JSDoc: мост ведёт дверь «➕ Создать поток» на выбор модуля — моста нет (D-OS-14)
  - `frontend/peer-review/logic/src/read-scope-reviews/scope-reviews.scode.test.ts` — код экрана несуществующей ui-spec (S02–S07)
  - `backend/peer-review/src/review-campaign/uc/get-campaign-recipients.uc.ts` — то же
  - `backend/peer-review/src/review/uc/get-my-review.uc.test.ts` — то же
- **Признак:** `Полная валидация словаря|questionnaireTarget|войти в занятие с нужного шага|мост старого механизма|мост ведёт её|GetStreamLessonStepsUcDef.+остальные — только заголовки|\bS0[2-7]\b`
- **Корень:** `{platform,backend,frontend}/**`
- **Причина:** найдено сверкой концепций модулей с кодом (работа `module-concepts`, 2026-12-15; листы `platform/domain/docs/dossier.md` § 3, `platform/ui/docs/learning.md` § 3, `platform/ui/docs/peer-review.md`, `platform/ui/docs/streams.md`). Источники: словарь — `backend/dossier/README.md`; вход карточки студента — `frontend/streams/logic/src/view-stream-students/student-card.scode.ts:173`; программа без занятия — коммит `e6508f414` и JSDoc `platform/ui/src/learning/shared/program-step.screen.ts`; закрытие долга — коммит `363c90069`; ui-spec в репо нет (`git ls-files | grep -i ui-spec` пусто). Правка кода, описаний и снимков состояния — вне рамки работы документов.
- **Триггер:** правка файла из Места — его комментарий или описание чинится тем же коммитом, glob снимается
- **Критерий снятия:** комментарии и описания говорят то, что делает код; страницы состояния пересобраны (`bun run docs:gen`); признака в Месте нет

### C-DEBT-113: анкету желания узнают по форме `ownerInfo`, а не по метке владельца
- **Место:** `platform/domain/src/wish/wish/wish-questionnaire-owner.ts` — `WishQuestionnaireOwner.parse`: своей считается любая анкета, чей `ownerInfo` проходит схему `{ courseId }`
- **Признак:** `courseId: v\.pipe\(v\.string\(\), v\.minLength\(1\)\)`
- **Корень:** `platform/domain/src/wish/**`
- **Причина:** владелец анкет сейчас один — желание: `startQuestionnaire` зовёт только `createCourseWish` (`git grep -n StartQuestionnaireUcDef -- backend platform`), метки владельца в `ownerInfo` нет, а `courseId` модуль анкет считает известным ключом (`platform/domain/src/questionnaire/questionnaire/questionnaire.state.ts:66`). Второй владелец, положивший в `ownerInfo` `courseId` (анкеты в кампании отзывов — `docs/roadmap/metrics/peer-review-system.md`), получит реакции `confirmWish` и `abandonWish` на свои анкеты: желание человека на курс подтвердится или бросится чужой анкетой. Найдено концепцией `platform/domain/docs/wish.md` § 3 (работа `module-concepts`, 2026-12-15).
- **Триггер:** второй модуль запускает анкеты (`startQuestionnaire`) с `courseId` в `ownerInfo`
- **Критерий снятия:** `ownerInfo` анкеты желания несёт метку владельца, `parse` её сверяет; анкета другого владельца с тем же `courseId` желание не трогает — тест реакции; признака в Месте нет

### C-DEBT-114: уведомления `streams` в папках без сторис
- **Место:**
  - `platform/ui/src/streams/reinstate-student/*.ts` — уведомление «вернули в поток»
  - `platform/ui/src/streams/student-group/*.ts` — два уведомления группы студентов (напоминание о заявке, ждущей 3 дня, и настройка группы; заявка в группу и участник без основания ушли в Т3 Ф2 — о них сообщает «📋 Новая задача»)
  - `frontend/streams/logic/src/reinstate-student/*.ts` — их код
  - `frontend/streams/logic/src/student-group/*.ts` — то же
  - `frontend/streams/chat/src/reinstate-student/*.ts` — их представления
  - `frontend/streams/chat/src/student-group/*.ts` — то же
  - `platform/ui/src/streams/manage-stream/*.ts` — десять уведомлений цепочки простоя и конца потока без сторис (`lapseWarning`, `lapseReported`, `lapseRecorded`, `studentLapsed`, `studentLeft`, `studentGroupLeft`, `streamCompleted`, `streamTopicFinished`, `streamTopicWelcome`, `topicRemovalSoon`)
  - `frontend/streams/logic/src/manage-stream/*.ts` — их код
  - `frontend/streams/chat/src/manage-stream/*.ts` — их представления
- **Признак:** `Notification(Def\.define|Code|Presenter)`
- **Корень:** `{platform/ui/src/streams,frontend/streams/*/src}/{reinstate-student,student-group,manage-stream}/**`
- **Причина:** место уведомления — папка сторис или `shared/` модуля (`node_modules/dmg-ui/docs/reference/naming.md`, таблица видов, строка «Уведомление»; `node_modules/dmg-ui/docs/concepts/frontend-layers.md` п. 2 — папка на сторис); эти папки сторис не несут, `bun run arch:check` их не ловит. Перенос — три дерева (описание, код, представления) с импортами, вне рамки работы `module-concepts` (2026-12-15, концепция `platform/ui/docs/streams.md`). Папка `manage-stream/` — та же форма (У13 работы «Пауза в учёбе», 2026-12-18): в ней уведомлений десять, ни одной сторис; новое уведомление работа положила в `shared/` модуля (`pauseReported`).
- **Триггер:** правка уведомлений этих папок; работа, которая переносит задачи группы на механизм задач; для `manage-stream/` — ещё пересмотр границ `streams` и `learning` (`docs/roadmap/deferred-features.md` § 1): уведомления конца потока переезжают в `learning`, остальные — в `shared/` модуля
- **Критерий снятия:** уведомления — в папке сторис, на чей экран ведёт их ссылка, или в `shared/` модуля; папок без сторис в `platform/ui/src/streams` и `frontend/streams` нет; признака в Месте нет

### C-DEBT-115: приглашение на поток читает все желания всех людей
- **Место:** `backend/wish/src/wish/er/invite-wishers.er.ts` — реакция `inviteWishers` на каждое «поток создан» берёт все желания на курсы и на модули (`findAllByKind('course')`, `findAllByKind('module')`) в любом статусе, восстанавливает каждое в `WishAr`, и только потом `WishInvitationDcs` оставляет приглашаемые (выражено, подтверждено) с подходящей целью
- **Признак:** `findAllByKind\(`
- **Корень:** `backend/wish/src/wish/er/**`
- **Причина:** выборка целиком по виду цели — не разбор файла репозиторием (это C-DEBT-80 у записей студентов), а запрос реакции: отменённые, брошенные и реализованные желания и желания на чужие курсы читаются каждый раз. Выборки по статусу и цели у репозитория нет (`backend/wish/src/wish/wish.repo.ts`). Событие редкое — создание потока; порога в коде и замеров нет. Найдено концепцией `platform/domain/docs/wish.md` § 9 и ревью работы `module-concepts` (2026-12-15).
- **Триггер:** заметная задержка создания потока (жалоба ментора) или рост числа желаний до размеров, при которых замер реакции `inviteWishers` покажет её в логе; порог не назначен — назначить при первом замере
- **Критерий снятия:** реакция читает только приглашаемые желания (выборка репозитория по статусу и цели или индекс), замер реакции на числе желаний прода × 10 записан; признака в Месте нет

### C-DEBT-120: ссылка паузы в уведомлениях — всегда «⏸ Пауза»
- **Место:**
  - `platform/ui/src/streams/manage-stream/lapse-warning.notification.ts` — ссылка на экран срока паузы в `links()` Def; код (`frontend/streams/logic/src/manage-stream/lapse-warning.ncode.ts`) и вид (`frontend/streams/chat/src/manage-stream/lapse-warning.view.ts`) `lapseWarning`: в день после паузы «продлить» сказано только строкой текста
  - `platform/ui/src/streams/keep-student/student-kept.notification.ts` — ссылка «⏸ Пауза» у `studentKept` (работа «Пауза в учёбе», Ф6): подпись постоянна — `offer: extend` при открытой задаче ментора не бывает: задача отменяется взятием паузы, новая приходит через 2 полных дня после её конца, а продление — только встык
- **Признак:** `screen: PauseTermScreenDef`
- **Корень:** `platform/ui/src/**/*.notification.ts`
- **Причина:** подпись ссылки уведомления — одна на экран: `NotificationDef.linkLabel` берёт подпись первой ссылки на экран из `links()` (`node_modules/dmg-ui/packages/core/src/manifest/notification-def.ts:108`), а «⏸ Пауза» и «⏸ Продлить паузу» ведут на один экран `pauseTerm` (SC-4, SC-9 шаг 3). Обход У1 (`work/works/2026-12-17-study-pause/plan.md` § 1, в git до `fbb1920ae`): подпись всегда «⏸ Пауза», в день после паузы строка текста — «можно продлить паузу», экран по ссылке сам открывается видом продления. Работа «Пауза в учёбе», Ф4 UI (2026-12-18).
- **Триггер:** уведомлению со ссылкой на `pauseTerm` нужна подпись «⏸ Продлить паузу» (ссылка вне Места краснеет признаком) или ответ `dmg-ui` на DISC-UI-81
- **Критерий снятия:** в предупреждении дня после паузы ссылка — «⏸ Продлить паузу» (SC-9 шаг 3), признака в Месте нет

### C-DEBT-123: записи людей прежнего вида — распознавание и отказ
- **Место:**
  - `runners/assembly/src/infra/old-user-record.ts`, `runners/assembly/src/infra/old-user-record.test.ts` — признак прежней записи `users.json` (ключ `roles` или `admin`) и его тест
  - `runners/assembly/src/infra/data-dir-audit.ts` — прежние записи — каталог не годен
  - `runners/assembly/src/infra/data-dir-guard.ts` — отказ с порядком переезда; рядом лежит отложенный прежний файл (`MOVED_FILE`) — люди уже в сервисе; с адресом сервиса прежний файл ещё на месте — переезд не закончен (`unmovedProblem`)
  - `runners/assembly/src/index.ts` — экспорт признака: имя отложенного файла берёт скрипт переезда
- **Признак:** `OldUserRecord`
- **Корень:** `{backend,runners}/*/src/**`
- **Причина:** роли и личка бота переехали из записи пользователя к участнику, `ADMIN` стал `MODERATOR` (работы «Общее о человеке — отдельно от школьного», `work/archive/2026-12-23-user-split`, и «Модератор», `work/archive/2026-12-23-moderator`). Прежние поля в новой записи не бывают: первая же запись файла стёрла бы их у всех, кого ещё не перенесли. Каталог с ними не пускает страж — раньше любой записи и с адресом листа переезда; мимо стража файл цел тоже: `open-users` на лишних полях отказывает в чтении, но бот тогда поднялся бы и никого не узнавал. Поэтому до переезда бот не стартует.
- **Триггер:** откат на выпуск, который пишет записи прежнего вида, больше не нужен
- **Критерий снятия:** записей прежнего вида нет — и на проде; класса `OldUserRecord` и отказа о них нет; служебная запись бота — не модератор; признака в Месте нет

### C-DEBT-130: переезд людей в сервис — разовый скрипт
- **Место:** `scripts/users-move.ts`, `scripts/users-move/*.ts`, `scripts/users-move.test-kit.ts` — сборка участников из `users.json` версии `v0.31.0`, наполнение копии людей до запуска, обратная сборка `users.json` для отката; тесты — `scripts/users-move.test.ts`, `scripts/users-move-copy.test.ts`, `scripts/users-move-back.test.ts`, порядок — `docs/guides/ops/users-move.md` и листы, на которые он ведёт
- **Признак:** `UsersMove`
- **Корень:** `scripts/**`
- **Причина:** люди школы переезжают в общий сервис `open-users` один раз (работа `work/archive/2026-12-24-users-move`): роли и личка остаются у школы, и собрать их можно только из прежнего файла. После переезда скрипт нужен лишь откату на `v0.31.0`.
- **Триггер:** откат на `v0.31.0` больше не нужен
- **Критерий снятия:** скрипта с тестом и документа `docs/guides/ops/users-move.md` со ссылками на него нет; прежнего файла людей и снимков `*-users-move*` в `data/` сервера нет — удалены с «да» Нурболата; признака в Месте нет

### C-DEBT-131: в «Агента» и «Мои задачи» ведёт по одному модулю
- **Правило:** `UI-37`
- **Узел:** `openSchoolUi/agent`, `openSchoolUi/tasks`
- **Причина:** оба модуля — разделы со своим входом, а не чьи-то сторис: агента открывает команда `/agent`, «Мои задачи» — главное меню и `/tasks`. Правило считает только связи сторис, входы бота и меню для него не в счёт. К агенту ведёт рассказ о нём из школы, а с этой связью посчитаны и места агента: у «Моих задач» он единственный источник. Модуль агента приходит из пакета, переехать к школе не может.
- **Триггер:** в «Агента» и «Мои задачи» ведёт ещё по одному модулю, или UI-37 считает разделом модуль, в который ведёт точка входа приложения (заявка в `dmg-ui`)
- **Критерий снятия:** `arch:check` зелёный без этой записи

### C-DEBT-132: вклад «Моих задач» говорит о молчащем сервисе броском
- **Место:**
  - `frontend/app/src/service-silent.ts`, `frontend/app/src/service-silent.test.ts`, `frontend/app/src/index.ts` — исключение `ServiceSilent` и его экспорт
  - `frontend/*/logic/src/**/*-task.pcode.ts`, `frontend/*/logic/src/**/*-task.pcode.test.ts` — вклады, которые бросают его на отказ чтения, и их тесты
  - `frontend/tasks/logic/src/view-my-tasks/my-tasks.scode.ts` — «Мои задачи» ловят его вокруг `plugs.show` и отвечают отказом сервиса
  - `frontend/tasks/logic/src/view-my-tasks/{tasks-reminder,new-case}.ncode.ts`, `frontend/tasks/logic/src/view-my-tasks/{tasks-reminder,new-case}.ncode.test.ts` — утренняя сводка и «Новая задача» ловят его там же: сообщение уходит, на месте задачи — «[данные не получены]»
  - `frontend/tasks/logic/src/tasks-test-set.test-kit.ts` — условный вклад тестов
- **Признак:** `ServiceSilent`
- **Корень:** `frontend/*/{logic/,}src/**`
- **Причина:** `load` вклада возвращает данные или «задачи нет», а отказа не передаёт (`node_modules/dmg-ui/docs/guides/service-module.md` § 3): прочий отказ чтения — бросок, экран отвечает «Внутренняя ошибка». Поток и записи студентов хранит polis, и молчит он при каждом своём перезапуске — это не дефект. Уведомления того же места («Новая задача», утренняя сводка) ловят его сами: без этого сообщение не уходило бы, а отметка «напомнили» у задачи уже стоит.
- **Триггер:** ответ `dmg-ui` на R-164 (`~/dev/agora/requests/R-164-open-school-plug-refusal.md`): вклад вправе вернуть отказ чтения
- **Критерий снятия:** вклады возвращают отказ чтения, «Мои задачи», «Новая задача» и утренняя сводка узнают о нём без `catch`, класса `ServiceSilent` нет; признака в Месте нет
