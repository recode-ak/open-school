# Долг кода (`C-DEBT-<n>`)

**Назначение:** открытые временные нарушения целевой архитектуры в коде open-school. Правила и формат — лист «Очереди» основы (`node_modules/dmg-core/docs/product/queues.md`), своё школы — [README.md](./README.md) §1–2; проверка — `bun run arch:check`.

**Серия:** `C-DEBT-<n>`

**Последний выданный ID:** C-DEBT-122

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
  - `scripts/lapse-preview.ts` — зона школы для дат в выводе
  - `scripts/pause-preview.ts` — то же, и день паузы по зоне школы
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


### C-DEBT-74: правило «ментор школы или админ» — копия в UI
- **Место:** `frontend/home/logic/src/open-menu/home-menu.scode.ts` — доступность двери «🛠️ Менторинг» по `subject.isSchoolMentor() || subject.isAdmin()`
- **Признак:** `\.isSchoolMentor\(\)`
- **Корень:** `frontend/home/**/src/**`
- **Причина:** трек `main-menu-dmg-ui`, Ф2 (2026-12-07): готового правила «ментор школы или админ» в домене нет (`StreamPolicy.rules.canCreate` — только ментор школы, админ не создаёт); узкий `HomeSubject` повторяет прежний `MentorBridgeController`. Копия правила в UI — против D-UI-98; скрытие кнопки — показ, защита остаётся в UC (D-UI-29).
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
- **Причина:** ревью Ф1 работы `work/archive/2026-12-11-tasks-organizer` (находка 6): файл растёт на «организаторы × решённые дела», а чтение главного экрана растёт вместе с ним. С Т2 карты [tasks](../../../work/maps/tasks.md) — ещё одна запись на каждую начатую обычную анкету (дело «Завершить анкету» её респондента; закрытая реакцией или сверкой остаётся в файле). Закрытые задачи держим: исход дела нужен будущему «кто и когда решил» ([DISC-OS-39](../discussion.md)); срок хранения не решён. **Решено в Т2** (до выпуска вида анкеты): хранение не меняем — рост на анкету до порога размера далёк, отдельное хранение закрытых сейчас — затраты без нагрузки. Тот же приём, что в C-DEBT-80. С Т2 анкета по простою не закрывается: дело «Завершить анкету» и анкета в работе уходят только завершением или «Прервать», поэтому растут и открытые задачи, и выборки — суточная сверка анкет отдаёт все анкеты в работе, обход напоминаний `remindIdleQuestionnaires` раз в 5 минут разбирает весь файл анкет, в том числе анкеты, которым больше нечего слать (итог против плана Т2, заметка 6 — `work/2026-12-12-tasks-questionnaire/reviews/architecture.md` (git `aff17108a`)). С Т3 — дела ментора и студента о простое, итоге и заявке в поток и два дела на окно отзывов (ментору и субъекту); хранение снова не меняли.
- **Триггер:** `task/tasks.json` больше ~2 000 записей или 1 МБ; жалоба на задержку главного меню. Постоянного датчика у порога нет, лог сверки пишется только при изменениях. Замер — проверкой выпуска с Т3 ([release-check.md](../../guides/testing/release-check.md), «Порядок», «После выкатки»): размер `task/tasks.json` и открытые задачи по видам после первой сверки, только чтение, data-keeper; следующий выпуск с новым видом дела — та же строка
- **Критерий снятия:** открытые задачи человека читаются без разбора всего файла (индекс открытых, отдельное хранение закрытых или срок хранения закрытых с чисткой сверками владельцев — `sync-organizer-tasks`, `sync-questionnaire-tasks`, `sync-student-tasks`, `sync-review-tasks`); признака в Месте нет

### C-DEBT-92: срок «ещё ждёт» — число в домене и литерал в текстах
- **Место:** `frontend/streams/chat/src/student-group/group-join-request-lingering-reminder.view.ts`, `platform/ui/src/streams/student-group/group-join-request-lingering-reminder.notification.ts` — текст «ждёт 3 дня» и `label` уведомления; порог — `JOIN_REQUEST_LINGER_MS` в `platform/domain/src/stream/student-group.const.ts`
- **Признак:** `ждёт 3 дня(\$|')`
- **Корень:** `{frontend,platform/ui}/**/src/**`
- **Причина:** итог против плана работы [group-answer](../../../work/archive/2026-12-12-group-answer/spec.md) (DISC-OS-38, architect). Порог «ещё ждёт» — константа домена, наружу она не экспортируется. Напоминание организаторам пишет срок литералом в тексте и в `label`, теста на совпадение нет. Меняя порог, легко забыть текст.
- **Триггер:** правка `JOIN_REQUEST_LINGER_MS`; пересмотр напоминаний в Т4 карты [tasks](../../../work/maps/tasks.md) ([карта задач](../tasks-system.md), «Открытые вопросы», п. 1); срок станет настройкой школы
- **Критерий снятия:** срок в тексте напоминания берётся из одного источника с порогом (полезная нагрузка уведомления или общая константа) или их совпадение проверяет тест; признака в Месте нет

### C-DEBT-100: `listUsers` и `getUserByTelegramId` отдают гостю всю запись
- **Место:** `platform/domain/src/user/user/uc/list-users.uc.ts`, `platform/domain/src/user/user/uc/get-user-by-telegram-id.uc.ts` — `callers` с `guest`, `allowAll`, выход — вся запись (`UserView`: `telegramId`, роли, зона); у `listUsers` нет потолка `limit` и есть фильтр по `telegramId`
- **Признак:** `output: (v\.array\()?UserView`
- **Корень:** `platform/domain/src/user/user/uc/{list-users,get-user-by-telegram-id}.uc.ts`
- **Причина:** та же, что у снятого C-DEBT-79 (один вид на все чтения): работа `work/archive/2026-12-12-user-public-view/work.md` закрыла `getUser` и `getUsersByIds`, эти два — за её рамкой (ревью: security-auditor, находка 1). Сейчас вызывающих с канала нет: `listUsers` зовут ручной вызов (`dmg-core call`), `getUserByTelegramId` — резолвер бота от системы; гостевой вход — наследие «вход бота для незарегистрированного гостя». Открыто у product: нужен ли заместителю (`DelegateCaller`, только чтение) доступ к своей записи принципала через `getMyAccount` (`personal`), и помечать ли `telegramId` `F.sensitive`.
- **Триггер:** web-канал, внешний API или любой транспорт с прямым вызовом UC по имени — тот же, что был у C-DEBT-79
- **Критерий снятия:** `listUsers` и `getUserByTelegramId` гостю и пользователю недоступны (`callers: ['system']`) или отдают публичный вид; у `listUsers` есть потолок `limit`; признака в Месте нет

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
  - `frontend/peer-review/chat/src/shared/review-texts.ts` — код экрана несуществующей ui-spec (S02–S07)
  - `frontend/peer-review/logic/src/read-scope-reviews/scope-reviews.scode.test.ts` — то же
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
  - `platform/ui/src/streams/student-group/*.ts` — два уведомления группы студентов (напоминание о заявке, ждущей 3 дня, и настройка группы; заявка в группу и участник без основания ушли в Т3 Ф2 — их дела сообщает «📋 Новое дело»)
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
- **Триггер:** правка уведомлений этих папок; работа «Место организатора» (`work/index.md`, раздел «Очередь»), которая переносит дела группы на механизм задач; для `manage-stream/` — ещё пересмотр границ `streams` и `learning` (`docs/roadmap/deferred-features.md` § 1): уведомления конца потока переезжают в `learning`, остальные — в `shared/` модуля
- **Критерий снятия:** уведомления — в папке сторис, на чей экран ведёт их ссылка, или в `shared/` модуля; папок без сторис в `platform/ui/src/streams` и `frontend/streams` нет; признака в Месте нет

### C-DEBT-115: приглашение на поток читает все желания всех людей
- **Место:** `backend/wish/src/wish/er/invite-wishers.er.ts` — реакция `inviteWishers` на каждое «поток создан» берёт все желания на курсы и на модули (`findAllByKind('course')`, `findAllByKind('module')`) в любом статусе, восстанавливает каждое в `WishAr`, и только потом `WishInvitationDcs` оставляет приглашаемые (выражено, подтверждено) с подходящей целью
- **Признак:** `findAllByKind\(`
- **Корень:** `backend/wish/src/wish/er/**`
- **Причина:** выборка целиком по виду цели — не разбор файла репозиторием (это C-DEBT-80 у записей студентов), а запрос реакции: отменённые, брошенные и реализованные желания и желания на чужие курсы читаются каждый раз. Выборки по статусу и цели у репозитория нет (`backend/wish/src/wish/wish.repo.ts`). Событие редкое — создание потока; порога в коде и замеров нет. Найдено концепцией `platform/domain/docs/wish.md` § 9 и ревью работы `module-concepts` (2026-12-15).
- **Триггер:** заметная задержка создания потока (жалоба ментора) или рост числа желаний до размеров, при которых замер реакции `inviteWishers` покажет её в логе; порог не назначен — назначить при первом замере
- **Критерий снятия:** реакция читает только приглашаемые желания (выборка репозитория по статусу и цели или индекс), замер реакции на числе желаний прода × 10 записан; признака в Месте нет

### C-DEBT-118: выход экрана без второй строки — подстановка пустого поля
- **Место:** `platform/ui/src/learning/take-pause/pause-term.screen.ts` — выходы итога паузы без строки «📅» (`taken`, `extended`, `again`, `takenTold`, `extendedTold`): `description: NONE` (`'{none}'`), поле данных `none: v.literal('')`
- **Признак:** `'\{none\}'`
- **Корень:** `platform/ui/src/**`
- **Причина:** итог экрана — выход по случаю с текстом в Def (образец `keptUntil`/`keptQuiet`, `keep-term.screen.ts`), а выхода без второй строки платформа не выражает: `description` обязателен (`ItemTexts`, `node_modules/dmg-ui/packages/core/src/manifest/screen-def.types.ts:41`), пустой ловит UI-13, канал пустую часть опускает (`node_modules/dmg-ui/packages/chat-ui/src/conversation/conversation-replies.ts:508`). Обход: описание из одной подстановки пустого поля; схема `v.literal('')` держит, что человеческого текста в коде нет. Работа «Пауза в учёбе», Ф2 UI (2026-12-18); Ф3 UI — строка ментора, выходов итога 10, из них 5 с обходом.
- **Триггер:** ответ `dmg-ui` на заявку R-61 (выход без второй строки; подана в Ф3 «Пауза в учёбе», 10 выходов итога) или второй выход-итог одной строкой на другом экране
- **Критерий снятия:** у выхода без второй строки `description` нет (или пакет даёт свой способ), признака в Месте нет

### C-DEBT-119: строки дел «Моих задач», которые собирает код вклада, а не Def
- **Место:** `frontend/streams/logic/src/keep-student/student-idle-task.pcode.ts`, `frontend/learning/logic/src/resume-study/study-stalled-task.pcode.ts`, `frontend/peer-review/logic/src/write-fate-reviews/subject-reviews-task.pcode.ts`, `frontend/peer-review/logic/src/write-mentee-review/mentor-review-task.pcode.ts`, `frontend/streams/logic/src/decide-enrollment-request/enrollment-request-task.pcode.ts`, `frontend/questionnaire/logic/src/fill-questionnaire/questionnaire-task.pcode.ts` — у «Студент не занимается» `stalledLine`, `keepLine` (строка есть при значении), `lapseLine` (две ветки по `warned`), `noticeLine` (две ветки по `keep`), `leftLine` (совет о паузе / не осталось / нет — по `offer`); у «Учёба стоит» `calmLine` (ветка по `offer`), `leftLine` (осталось / не осталось), `lapseLine` (по `warned`), заголовок и `notice` («Новое дело») по виду дела (обычный / конец паузы: `title`, `notice` выбирают текст по виду, `STALLED_TEXTS.title` / `pauseTitle`), `mentorLine` (ветки по `mentorNoticedAt` и `mentorLearnsAt`: ментору сообщено / дата обхода / нет); у «Отзывов после потока» `askLine` и `noticeLine` (ветка по числу адресатов), `endingLine` (`FateEnding.studentLine`); у «Отзыва о подопечном» `ending` (`FateEnding.mentorTail`, ветки по исходу); у заявки на поток `questionnaireLine` (строка есть при анкете); у анкеты `about` (ветка по курсу) и `courseLine` (строка есть при курсе)
- **Признак:** `^\s+((stalled|keep|lapse|notice|ask|ending|questionnaire|course|calm|mentor|left)Line|ending|about):|^\s+(title|notice): DefText\.fill\(`
- **Корень:** `frontend/{streams,peer-review,questionnaire,learning}/logic/src/**/*.pcode.ts`
- **Причина:** у текстов вклада в `dmg-ui` 0.46.0 нет ветки: шаблон — строка или список строк, заполнение — только подстановка `{путь}` (`node_modules/dmg-ui/packages/core/src/manifest/plug-def.types.ts:113`, `node_modules/dmg-ui/packages/core/src/manifest/def-text.ts:27`), показ выбрасывает только строку, пустую после подстановок целиком (`node_modules/dmg-ui/packages/core/src/manifest/plug-show.ts:60`). Строка с двумя ветками или строка, которой нет без значения, пишется в коде вклада и уходит в Def подстановкой `{…Line}` — правила графа UI-13 и UI-44, голос и замер текстов её не видят. Разбор — `work/works/2026-12-18-plug-texts-check` (т17); вклад «Учёба стоит» взят в Место работой «Пауза в учёбе», Ф4 UI (2026-12-18).
- **Триггер:** выпуск `dmg-ui` с ветками текста вклада в Def (заявка agora R-63)
- **Критерий снятия:** шаблоны веток и строк, которых нет без значения, — в Def вкладов; код вклада отдаёт данные (даты по зоне человека, признаки ветки), а не строки; снимки карточек и «📋 Новое дело» — без изменений; признака в Месте нет

### C-DEBT-120: ссылка паузы в уведомлениях — всегда «⏸ Пауза»
- **Место:**
  - `platform/ui/src/streams/manage-stream/lapse-warning.notification.ts` — ссылка на экран срока паузы в `links()` Def; код (`frontend/streams/logic/src/manage-stream/lapse-warning.ncode.ts`) и вид (`frontend/streams/chat/src/manage-stream/lapse-warning.view.ts`) `lapseWarning`: в день после паузы «продлить» сказано только строкой текста
  - `platform/ui/src/streams/keep-student/student-kept.notification.ts` — ссылка «⏸ Пауза» у `studentKept` (работа «Пауза в учёбе», Ф6): подпись постоянна — `offer: extend` при открытом деле ментора не бывает: дело отменяется взятием паузы, новое приходит через 2 полных дня после её конца, а продление — только встык
- **Признак:** `screen: PauseTermScreenDef`
- **Корень:** `platform/ui/src/**/*.notification.ts`
- **Причина:** подпись ссылки уведомления — одна на экран: `NotificationDef.linkLabel` берёт подпись первой ссылки на экран из `links()` (`node_modules/dmg-ui/packages/core/src/manifest/notification-def.ts:108`), а «⏸ Пауза» и «⏸ Продлить паузу» ведут на один экран `pauseTerm` (SC-4, SC-9 шаг 3). Обход У1 (`work/works/2026-12-17-study-pause/plan.md` § 1, в git до `fbb1920ae`): подпись всегда «⏸ Пауза», в день после паузы строка текста — «можно продлить паузу», экран по ссылке сам открывается видом продления. Работа «Пауза в учёбе», Ф4 UI (2026-12-18).
- **Триггер:** уведомлению со ссылкой на `pauseTerm` нужна подпись «⏸ Продлить паузу» (ссылка вне Места краснеет признаком) или ответ `dmg-ui` на DISC-UI-81
- **Критерий снятия:** в предупреждении дня после паузы ссылка — «⏸ Продлить паузу» (SC-9 шаг 3), признака в Месте нет

### C-DEBT-121: хаб «Моя учёба» в `shared/` вместо папки своей сторис
- **Место:**
  - `platform/ui/src/learning/shared/study-hub.screen.ts` — экран `studyHub`
  - `frontend/learning/logic/src/shared/study-hub.scode.ts` — его код
  - `frontend/learning/chat/src/shared/study-hub.view.ts` — его представление
- **Признак:** `export (const|class) StudyHub(ScreenDef|ScreenCode|View)\b`
- **Корень:** `{platform/ui/src/learning/shared,frontend/learning/logic/src/shared,frontend/learning/chat/src/shared}/**`
- **Причина:** хаб открывает одна сторис — `myStudy` (`platform/ui/src/learning/my-study/my-study.story.ts`, `screens`), а сторис `takePause` только ведёт на него после выхода (цель `after`). Проверка NM-01 считает «открывающей» любую сторис, что импортирует файл экрана (`node_modules/dmg-ui/packages/core/testing/ui-screen-stories.ts:21-26`), и требует для «экрана двух сторис» папку `shared/` (`node_modules/dmg-ui/docs/reference/rules.md:153`). Обход: хаб перенесён из `my-study/` в `shared/` (три дерева: описание, код, представление). Заявка `dmg-ui` — agora R-55. Работа «Пауза в учёбе», Ф1 UI (2026-12-18).
- **Триггер:** выпуск `dmg-ui` с правкой R-55 (место экрана выводится по `screens` сторис, а не по любому импорту)
- **Критерий снятия:** хаб в `my-study/` во всех трёх деревьях, в `shared/` модуля `learning` файлов `study-hub.*` нет; `bun run arch:check` зелёный без обхода; признака в Месте нет

### C-DEBT-122: «📅» в уведомлениях `studentKept` и `pauseReported` — в зоне школы, на деле «Учёба стоит» — в зоне человека
- **Место:** `frontend/streams/logic/src/keep-student/student-kept.ncode.ts`, `frontend/streams/logic/src/shared/pause-reported.ncode.ts` — даты предупреждения, записи «перестал учиться» и дня дела (`warnDay`, `recordDay`, `caseDay`, `wasDay`, `day`) считаются `LocalZone` школы, зона приходит в конструктор кода
- **Признак:** `this\.zone\.dayOf\(`
- **Корень:** `frontend/streams/logic/src/{keep-student,shared}/*.ncode.ts`
- **Причина:** у кода уведомления нет места получателя: `NotificationLoadContext` несёт `payload`, `read`, `plugs` (`node_modules/dmg-ui/packages/core/src/runtime/notification-code.types.ts:27`), а коды экрана и вклада получают `ActionContext` с `timeZone`. Та же строка «📅» на деле «Учёба стоит» считается по зоне человека (`frontend/learning/logic/src/resume-study/study-stalled-task.pcode.ts:117`); у человека западнее школы дни расходятся на один (SC-16 шаг 4: сведение одинаково на двух экранах). Школа одна, зона UTC+5 — сегодня расхождения нет. Заявка `dmg-ui` — agora R-69. Работа «Пауза в учёбе», Ф6 (2026-12-18).
- **Триггер:** ответ `dmg-ui` на R-69 (место получателя в `NotificationLoadContext`) или первый человек вне зоны школы (студент или ментор с зоной, отличной от зоны школы)
- **Критерий снятия:** коды двух уведомлений считают дни по месту получателя, зона школы в их конструкторе не нужна; «📅» в уведомлении и на деле «Учёба стоит» — в одной зоне (тест кода с получателем западнее школы); признака в Месте нет
