# Бриф Ф4. Простой: «Учёба стоит» и «не занимается»

> Стадия — проектирование, бриф фазы (`node_modules/dmg-core/docs/product/processes/stages/design.md`, «Бриф фазы»). Вход — [plan.md](../plan.md) (Ф4; § 1 расхождения 4, 10, 14; § 3 «Дела простоя открывает только обход», «Потоки — запись студента», «„Оставить“», «Обход бездействия», «UI»; § 5; § 6; § 8), [spec.md](../spec.md) (SC-2, SC-5, SC-6, SC-9 п. 4, SC-10, SC-13, К-2…К-6, К-9, К-12, § 3 «Шаблон карточки дела», § 4 «Лента событий», «Правила», «Модель», § 5 — решения 2026-12-15, § 6). Решения: D-OS-19, D-OS-23; долг: D-DEBT-52, T-DEBT-27 (`bunx dmg-core docs show <ID>`). Образцы — брифы и ревью Ф1–Ф3 ([2-new-case-enrollment.md](./2-new-case-enrollment.md), [3-request-questionnaire.md](./3-request-questionnaire.md), [reviews/f3-review.md](../reviews/f3-review.md)). Формат — штурм одной комнатой, шляпы по очереди: tech-lead домена и прикладного слоя, tech-lead UI (шаги 1–3), test-designer обоих слоёв (шаг 4), data-keeper (запись студента, снимки бесед), security-auditor (`keepStudent`, ввод срока, новое чтение), architect (события, виды, связи), product, ux, voice (тексты). Сверено на `5b933b874` (ветка `tasks-mentor`), `dmg-core` `0.24.1`, `dmg-ui` `0.44.0` (`package.json:15`–`:16`; в плане — `0.43.0`, подъём после плана). Живые данные не читались. Спайк — один (§ 10, «Данные»): прежняя схема записи студента разбирает запись с новым полем.

## 1. Цель и режим

**Цель.** Студент на 5-й день без занятий получает одно «📋 Новое дело» и видит в «Моих задачах» дело «⏸ Учёба стоит» с «▶️ К учёбе» (открывается его текущий шаг) и «🚪 Покинуть учёбу». Ментор на 7-й день получает одно «📋 Новое дело» и видит дело «🛑 … не занимается» с советом связаться и «🤝 Оставить»: срок кнопкой («Через неделю», «Через две недели», «🔕 Не напоминать») или своим `Nd`/`Nw` сообщением на том же шаге; студенту — «🤝 Ментор оставил тебя в потоке …». В выбранный день, если учёба так и стоит, дело ментору открывается снова с «Новым делом». Повторов «каждые 2 дня» нет. Простоя до запуска потока нет. Уходят «Кандидат на снятие» (уведомление, экран, сторис) и уведомление «Учёба стоит» с угрозой.

**Режим** — новое поведение. Сохраняется (К-13): «Покинуть учёбу» на карточке потока, экран итога (в том числе «⛔ Снять с учёбы» — уходит в Ф5), возврат выбывшего ментором, «Ты снят…» (Ф5), занятие и шаг учёбы, прочие уведомления потоков (§ 6).

**Истории:** Алексей US-3; Ержан US-3, US-5; Тимур US-1–US-5; Марина US-1–US-4. **К-2** (без строки «📅» о записи — Ф5, § 2), **К-3**, **К-4**, **К-5**, **К-6**, **К-9**, **К-12** (дела простоя на выпуске), часть **К-14** (экран кандидата, «Кандидат на снятие», «Учёба стоит» с угрозой).

## 2. Границы

**Узлы** (страницы состояния, `docs/state/`):

- домен потоков — `docs/state/open-school/stream/index.md`: агрегат `student` (новое поле, события `studyResumed`, `mentorKept`; `inactivityRemoveCandidate` → `inactivityReported`; новые ошибки), Job `inactivitySweep`, `syncStudentTasks` (+2 вида), новые UC `keepStudent`, `getStudentIdle`; уходит UC `getStudentInactivity`; новые ER `openStudyStalledTask`, `openStudentIdleTask`, `closeIdleTasks`;
- домен задач — без правки (`openTasks`, `closeTasks`, `syncTasks` — как есть);
- UI `streams` — `docs/state/openSchoolUi/streams/index.md`: новый вклад `studentIdleTask`, новая сторис `keepStudent` (экран `keepStudent`), новое уведомление `studentKept`; уходят сторис `manageStream`, экран `removeCandidate`, уведомления `candidateNotice`, `studyStalled`;
- UI `learning` — `docs/state/openSchoolUi/learning/index.md`: новый вклад `studyStalledTask`, новая сторис `resumeStudy` (`start` — экран `studyStep`); экраны `studyStep`, `stepDone` переезжают в `learning/shared/`.

**Файлы.**

| Что | Где |
|---|---|
| запись студента | `platform/domain/src/stream/student/student.state.ts` (поле `mentorKeep`; описание `notices`), `student.types.ts` (пороги; уходит `NOTICE_EVERY_DAYS`; `InactivityFacts` += `streamRunning`), `student.ar.ts` (обход, `keep`, сброс, `activate`), `student.events.ts`, `student.errors.ts`, `student.policy.ts` (`canKeep`, `canSeeIdle`), `student.fixture.ts` |
| срок | новый `platform/domain/src/stream/study-term.ts` (+ тест) — разбор `Nd`/`Nw` с границами; схема входа `KeepTermVo` |
| виды и конверт | `platform/domain/src/stream/stream-tasks.const.ts`, `stream-tasks.types.ts`; новый `platform/domain/src/stream/student-idle-tasks.ts` |
| UC | новые `platform/domain/src/stream/student/uc/keep-student.uc.ts`, `get-student-idle.uc.ts`; уходит `get-student-inactivity.uc.ts`; `backend/stream/src/student/uc/` — те же (+ тесты), `student-uc.fixture.ts` |
| ER и Job | новые `platform/domain/src/stream/student/er/open-study-stalled-task.er.ts`, `open-student-idle-task.er.ts`, `close-idle-tasks.er.ts` и `backend/stream/src/student/er/` (+ тесты); `platform/domain/src/stream/student/job/inactivity-sweep.job.ts`, `sync-student-tasks.job.ts`, `backend/stream/src/student/job/inactivity-sweep.job.ts`, `sync-student-tasks.job.ts` (+ тесты) |
| регистрация домена | `platform/domain/src/stream/stream.module.ts`, `contract.ts`, `index.ts`; `backend/stream/src/stream.module.ts` |
| вклад ментора, «Оставить» | новые `platform/ui/src/streams/keep-student/student-idle-task.plug.ts`, `keep-student.story.ts`, `keep-student.screen.ts`, `student-kept.notification.ts`; `frontend/streams/logic/src/keep-student/*.pcode.ts`, `*.scode.ts`, `*.ncode.ts` (+ тесты); `frontend/streams/chat/src/keep-student/*.view.ts`; `platform/ui/src/streams/shared/idle-data.ts` (тексты, общие с `learning`) |
| вклад студента, «К учёбе» | новые `platform/ui/src/learning/resume-study/study-stalled-task.plug.ts`, `resume-study.story.ts`; `frontend/learning/logic/src/resume-study/study-stalled-task.pcode.ts` (+ тест); перенос `platform/ui/src/learning/my-study/study-step.screen.ts`, `step-done.screen.ts` → `platform/ui/src/learning/shared/` (код экранов `frontend/learning/*/src/my-study/` — по `NM-01`, `scripts/ui-file-names.test.ts`: переносится, если правило имён требует; **не сверено**) |
| регистрация UI | `platform/ui/src/streams/streams.ui-module.ts`, `platform/ui/src/learning/learning.ui-module.ts`, `platform/ui/src/index.ts`, `frontend/streams/logic/src/streams-codes.ts`, `frontend/learning/logic/src/learning-codes.ts`, `frontend/streams/chat/src/streams-chat.views.ts`, представления `learning`; `runners/bot/src/ui/open-school-bot.ui-app.ts`, `open-school-bot.preview.test.ts` (+ `.snap`) |
| e2e | `runners/bot/tests/e2e/streams-inactivity.e2e.test.ts` (переписывается), `runners/bot/tests/e2e/tasks.e2e.test.ts` (по образцу Ф2) |

**Вне фазы:** срок потока, предупреждения студенту и ментору о записи, системная запись «перестал учиться», уход `markAbandoned`, «⛔ Снять с учёбы» на экране итога, «Ты снят…» (Ф5); строка карточки ментора «📅 Если учёба так и будет стоять: … — предупреждение студенту, … — запишем «перестал учиться»» и «; дата записи не сдвигается» в «что будет» у «Оставить» — Ф5: до неё записи нет, текст не обещает больше, чем делает код (`docs/product/about/voice.md:35`); «Пауза» (не-цель spec); напоминания о висящих делах (Т4); прочие слова «снят», «вы», прощание `streamLeft` (Ф7). Модуль задач не меняется.

**Поиск по признаку** (описанное поведение: «повтор каждые 2 дня», «кандидат на снятие», «учёба стоит» с угрозой, «обход шлёт зачисленным до запуска», «чтение дней простоя публично»), на `5b933b874`:

```bash
git grep -n -i -E "кандидат на снятие|кандидат[аеу]? на снят|Учёба стоит|каждые (2|два) дн|через 2 дня|бездейств|inactivitySweep|inactivity-sweep|removeCandidate|candidateNotice|studyStalled|manageStream|NOTICE_EVERY_DAYS|getStudentInactivity|не занимается" -- docs platform/ui/docs platform/domain/docs ':!docs/state' ':!docs/roadmap/archive' ':!docs/research'
git grep -n -i -E "каждые 2 дня|через 2 дня|NOTICE_EVERY_DAYS|REMOVE_AFTER_DAYS|inactivityRemoveCandidate|wasWarned|кандидат на сн|InactivityFacts|getStudentInactivity" -- platform/domain/src platform/ui/src frontend backend runners/bot/src runners/bot/tests ':!*.snap'
git grep -n -E "ManageStreamStoryDef|RemoveCandidateScreenDef|CandidateNoticeNotificationDef|StudyStalledNotificationDef|GetStudentInactivityUcDef" -- platform frontend runners backend ':!*.snap'
```

Найдено (вне файлов, которые уходят целиком):

- решения: D-OS-23 — `docs/decisions.md:459`–`:466` (верно, правки нет); D-OS-19 — `docs/decisions.md:399` (п. 3 контракта — образцы чтений; правка — § 9);
- концепция домена потоков — `platform/domain/docs/stream.md:73` («студенту с пятого дня, ментору с седьмого, затем каждые два дня; на её основе ментор и снимает»), § 2 `:17` («активен с» — одобрение и возврат; запуск — нет), `:39` («ментору „кандидат на снятие“»);
- концепция UI потоков — `platform/ui/docs/streams.md:36` (`manageStream` — «вход только из уведомления»), `:54` (вклады `streams`), `:60` («В коде пока есть разбор бездействующего…»);
- концепция UI учёбы — `platform/ui/docs/learning.md` § 2 (`:15`–`:17`, «три сторис»);
- концепция UI задач — `platform/ui/docs/tasks.md` § 5 «Кто что приносит» (`:37`);
- концепция UI ментора — `platform/ui/docs/mentoring.md:17` («кандидат на снятие» в составе `streams`), `:50` («кандидат на снятие, итог, отзыв — дальше»);
- система задач — `docs/roadmap/tasks-system.md:60`–`:76` (сценарий «ментор снимает кандидата с учёбы»), `:110` (вопрос 6 — окно жизни кандидата);
- голос — `docs/product/about/voice.md:35` («Ещё нет в боте: кнопок под «учёба стоит», срока у «Оставить»…»);
- продукт — `docs/product/about/product.md:49` («мониторинг бездействия (предупреждения, снятие с учёбы…)» — «снятие» — Ф5/Ф7, в Ф4 только «дела простоя»);
- долг: D-DEBT-52 — `docs/roadmap/debt/product.md:134` (п. «Суть»: `study-stalled.view.ts:18`, `candidate-notice.notification.ts:28`, `remove-candidate.screen.ts:45`, `manage-stream.story.ts:14`); T-DEBT-27 — `docs/roadmap/debt/tests.md:20` (`inactivity-sweep.job.ts:35`);
- комментарии кода: `platform/domain/src/stream/student/student.types.ts:5`–`:9`, `student.ar.ts:532`–`:541` (`idleSince`), `:1117`–`:1124`, `:1250`–`:1255`, `student.state.ts:45`–`:52`, `platform/domain/src/stream/student/job/inactivity-sweep.job.ts:5`–`:12`, `platform/domain/src/stream/stream/uc/list-stream-mentors.uc.ts:9`, `backend/stream/src/stream/uc/list-stream-mentors.uc.test.ts:7`, `platform/domain/src/stream/student/student.events.ts:126`–`:148`, `platform/ui/src/streams/shared/inactivity-data.ts:3`–`:7`, `:30`–`:49`, `frontend/streams/logic/src/streams-world.test-kit.ts:199`, `:204`, `:290`, `:448`, `:598`, `platform/ui/src/learning/my-study/my-study.story.ts:18`–`:24`;
- тесты на уходящее: `runners/bot/tests/e2e/streams-inactivity.e2e.test.ts` (оба теста, `:77`, `:88`), `backend/stream/src/student/job/inactivity-sweep.job.test.ts` (повтор «через 2 дня» `:76`–`:95`, зачисленный `:49`), `platform/domain/src/stream/student/student.ar.test.ts:1278`–`:1425` (пороги и повтор), `backend/stream/src/student/uc/get-student-inactivity.uc.test.ts`, `frontend/streams/logic/src/manage-stream/{candidate-notice.ncode,remove-candidate.scode,study-stalled.ncode}.test.ts`; капсула данных `runners/bot/tests/data-capsule.test.ts:140` и `runners/bot/tests/fixtures/data-capsule/db/oplog/2026-11-25.jsonl:33` — история лога с прежним именем события (не трогать: лог — история; тест читает `inactivityWarning`, имя не меняется).

## 3. Было → станет

| Где | Было | Станет |
|---|---|---|
| обход, кого берёт | все записи «зачислен» и «учится» (`backend/stream/src/infra/student.json-repo.ts:51`), статус потока не смотрит | запись `active` и поток `isRunning()` (`platform/domain/src/stream/stream/stream.ar.ts:275`); зачисленному — ничего |
| обход, 5-й день | студенту `inactivityWarning`, затем каждые 2 дня (`student.ar.ts:1125`, `:1262`–`:1268`) | один раз на простой: отметки студента нет → отметка и событие |
| обход, 7-й день | ментору `inactivityRemoveCandidate {days, wasWarned}`, каждые 2 дня | `inactivityReported {days}` один раз на простой; снова — когда срок «Оставить» истёк и отметка ментора не новее решения (§ 5.2) |
| начало простоя у зачисленного | от последней активности, нет — от `enrolledAt` (`student.ar.ts:536`–`:541`, `:1256`–`:1259`); запуск выдаёт первый шаг записям без шагов (`platform/domain/src/stream/stream-launch.dcs.ts:46`–`:50`), `activate` момента не ставит (`student.ar.ts:602`–`:609`) | `activate` ставит `activeSince = at` (как `approve`, `reinstate`): простой не старше запуска и у записи с шагами (§ 5.2, «Сверка запуска») |
| отметки `notices` | «последняя отправка», повтор по периоду | «кому сообщено в этот простой»: значения и форма прежние, смысл — отметка; метка `F.service` снимается (по ним идут видимые правила — D-125 `dmg-core`) |
| «Оставить» | нет | `keepStudent` → поле `mentorKeep {at, until?}`, событие `mentorKept`; студенту — «Ментор оставил тебя» |
| сброс цепочки | `notices = []` в `activate`, `approve`, `reinstate`, `completeStep`, `startSession`, `continueSession`, `returnSession` (`student.ar.ts:606`, `:625`, `:677`, `:888`, `:962`, `:1044`, `:1079`) | те же места снимают и `mentorKeep`; действие студента (шаг, начало, продолжение, возврат занятия) при непустой цепочке публикует `studyResumed` |
| дела | нет | `stream.studyStalled` (студенту), `stream.studentIdle` (ментору): открывает реакция на событие обхода громко, сверка — тихо и только по отметке |
| 5-й день, студенту | уведомление «Учёба стоит … ментор может снять тебя» со ссылкой на карточку потока (`platform/ui/src/streams/manage-stream/study-stalled.notification.ts:17`–`:46`) | «📋 Новое дело: учёба в потоке «…» стоит 5 дн.» → карточка с «▶️ К учёбе», «🚪 Покинуть учёбу» |
| 7-й день, ментору | «🛑 Кандидат на снятие с учёбы» → экран кандидата с «⚠️ Снять с учёбы» (`candidate-notice.notification.ts`, `remove-candidate.screen.ts`, `manage-stream.story.ts`) | «📋 Новое дело: … не занимается 7 дн. в потоке «…»» → карточка с советом и «🤝 Оставить» |
| чтение простоя | `getStudentInactivity` (`allowAll`, только дни; `platform/domain/src/stream/student/uc/get-student-inactivity.uc.ts:12`) | `getStudentIdle` (сам студент или ментор потока): дни, отметки, «Оставить», состояние обоих дел, прогресс, текущий шаг (§ 5.4) |
| экран шага | только в `myStudy` (`platform/ui/src/learning/my-study/my-study.story.ts:42`) | ещё `start` сторис `resumeStudy` — экран в `learning/shared/` |

**Уходит** (Def, код, представление, регистрации, тесты, снимки): `ManageStreamStoryDef`, `RemoveCandidateScreenDef` — `platform/ui/src/streams/manage-stream/manage-stream.story.ts`, `remove-candidate.screen.ts`, `frontend/streams/logic/src/manage-stream/remove-candidate.scode.ts` (+ тест), `frontend/streams/chat/src/manage-stream/remove-candidate.view.ts`; `CandidateNoticeNotificationDef` — `platform/ui/src/streams/manage-stream/candidate-notice.notification.ts`, `frontend/streams/logic/src/manage-stream/candidate-notice.ncode.ts` (+ тест), `frontend/streams/chat/src/manage-stream/candidate-notice.view.ts`; `StudyStalledNotificationDef` — `study-stalled.notification.ts`, `study-stalled.ncode.ts` (+ тест), `study-stalled.view.ts`; `GetStudentInactivityUcDef` (домен, `backend`, тест); `RemoveCandidateFields`, `WasWarned` из `platform/ui/src/streams/shared/inactivity-data.ts:30`–`:49` (остальное в файле остаётся — им пользуются 20 файлов); части тест-кита `streams-world.test-kit.ts` о кандидате. Строки регистрации: `platform/ui/src/streams/streams.ui-module.ts:26`, `:27`, `:29`, `:36`, `:76`, `:96`, `:108`, `:109`; `platform/ui/src/index.ts:136`, `:137`, `:139`, `:146`; `frontend/streams/logic/src/streams-codes.ts:4`, `:21`, `:48`, `:105`, `:112`, `:119`; `runners/bot/src/ui/open-school-bot.ui-app.ts:6`, `:24`, `:56`, `:95`, `:121`, `:122`; `runners/bot/src/ui/open-school-bot.preview.test.ts:8`, `:43`, `:89`, `:379`–`:383`, `:481`–`:482`, `:486`–`:489` (11 примеров) и их снимки. Остаются в `manage-stream/`: `student-removed` (Ф5), `student-left`, `program-finished` (Ф6) и прочие уведомления.

## 4. Что уже есть

- **Фасад задач** — `openTasks` (новая задача после закрытой — снова событие: бриф Ф2 § 5.1), `closeTasks`, `syncTasks` (тихо) — `platform/domain/src/task/task/uc/`. Не меняется.
- **Образец вида записи студента** — Ф2: конверт `EnrollmentRequestTask` (`platform/domain/src/stream/enrollment-request-task.ts`), ER `open-/close-enrollment-request-task` (`backend/stream/src/student/er/`), задание `SyncStudentTasksJob` — «Ф4, Ф6 добавят свои виды записи» (`backend/stream/src/student/job/sync-student-tasks.job.ts:23`, шаг `forEach` по видам).
- **Обход** — `InactivitySweepJob` уже читает потоки одним `findByIds` и спрашивает «ждёт итога» у `StudentProgressDqs` (`backend/stream/src/student/job/inactivity-sweep.job.ts:31`–`:63`); пороги `WARN_AFTER_DAYS`, `REMOVE_AFTER_DAYS` (`student.types.ts:5`, `:7`); простой — `inactiveDays` (`student.ar.ts:1256`); ждущему итога ничего (`:1270`–`:1289`).
- **Сброс цепочки** — семь мест (§ 3) уже снимают `notices`: новое поле — в тех же местах.
- **Даты дня школы** — `SchoolDay.startOfDayAfter(at, days)` (`platform/domain/src/stream/school-day.ts:138`), зона школы — `StreamDeps.schoolZone` (`backend/stream/src/stream.module.ts:137`).
- **Прогресс и текущий шаг** — `StudentProgressDqs.computeProgress()`, `awaitsOutcome()`, `buildNavigationTree()`, `stepPosition()` (`platform/domain/src/stream/student-progress.dqs.ts:82`, `:97`, `:136`, `:244`); текущий шаг из дерева — `ProgramTree.current()` (`frontend/learning/logic/src/shared/program-tree.ts:60`), адрес шага — как у хаба (`frontend/learning/logic/src/my-study/study-hub.scode.ts:309`–`:325`).
- **Экран шага** — `studyStep {streamId, projectId, lessonId, stepId}`: без занятия — «▶️ Начать занятие» на том же шаге (`platform/ui/src/learning/my-study/study-step.screen.ts:46`–`:120`). Прецедент «экран — `start` второй сторис»: `StudyProgressScreenDef` в `learning/shared/`, `start` у `viewStudentProgress` и экран `myStudy` (`platform/ui/src/learning/view-student-progress/view-student-progress.story.ts:22`, `my-study.story.ts:41`); раскладка «экран двух сторис — в `UI/<m>/shared/`» (`node_modules/dmg-ui/docs/guides/story-screen-notification-project.md:12`).
- **«Кнопки и своё значение на одном шаге»** — экран пояса: действия выбора и основное `write` со своей проверкой по схеме домена (`platform/ui/src/profile/edit-profile/time-zone.screen.ts:10`–`:12`, `:91`–`:133`).
- **«Покинуть учёбу»** — `dropStudent` (`isSelf`, отказы `NOT_FOUND`, `NOT_STUDYING`; `platform/domain/src/stream/student/uc/drop-student.uc.ts`), подтверждение карточки потока «Покинуть учёбу?» / «Прогресс сохранится, но ментор больше не будет тебя сопровождать.» (`platform/ui/src/streams/view-stream/stream-card.screen.ts:174`–`:178`).
- **Право ментора** — `mentorOnly`/`isStreamMentor` (`platform/domain/src/stream/student/student.policy.ts:26`–`:54`); образец — `canDecideRequest` (`:78`).
- **Сервис «Мои задачи»** — место `taskKind` (`platform/ui/src/tasks/shared/task-kind.socket.ts`), «Новое дело» (Ф2), кит `TaskCaseHost` (`frontend/app/src/task-case-host.test-kit.ts`); вклад на экране получает `context` (зона), на уведомлении — нет (`node_modules/dmg-ui/packages/core/src/screen/plug-code.types.ts:27`–`:45`).
- **Выход сторис назад с заметкой** — цель `back` по умолчанию, текст выхода перед видом верха пути со свежими данными (D-UI-96, D-UI-54 `dmg-ui`).
- **Чего не создаём заново:** второго правила «ждёт ли дело» — одно у `StudentAr` на обход, сверку, `keepStudent` и чтение; второго разбора срока — `StudyTerm` (Ф5 возьмёт его же для срока потока); второго подтверждения «Покинуть учёбу» — общий текст с карточкой потока; второго текста совета ментору — общий с Ф5 (D-OS-20); своего «Нового дела» у видов.
- **Долг по узлам** (`git grep -n -i -E "inactiv|бездейств|sweep|кандидат на снят|remove-candidate|study-stalled|candidate-notice|getStudentInactivity|learning/my-study|study-step" -- docs/roadmap/debt docs/roadmap/discussion.md`): T-DEBT-27 — триггер сработал (правка `inactivity-sweep.job.ts`): случай Д-12 (§ 7) закрывает пункт `findByIds(streamIds.slice(0, 1))`, пункт удаляется из записи; D-DEBT-52 — «Суть» теряет ушедшие места (§ 9), запись остаётся до Ф7; C-DEBT-91 — два новых вида, хранение не меняем (строка проверки выпуска — план § 5).

## 5. Контракты

### 5.1. Запись студента — `student.state.ts`

```
mentorKeep: v.optional(v.pipe(v.object({
  at: F.timestamp('решения ментора «Оставить»'),
  until: v.optional(F.timestamp('до какого момента не напоминать ментору; нет — без срока')),
}), v.description('Решение ментора «Оставить»: держится до сброса цепочки')))
```

- Отдельное необязательное поле, не значение списка `StudentNoticeKind` (план § 3; откат — § 10). Не служебное: от него идут видимые правила и строка карточки.
- `notices` — значения `inactivity_warn_student`, `inactivity_warn_mentor` и форма `{kind, sentAt}` прежние (`student.state.ts:49`–`:61`); описание — «отметки простоя: студенту / ментору сообщено в этот простой»; `F.service` снимается (D-125: поле, от которого идёт видимое правило, — не служебное). `StudentView` по-прежнему без `notices`; `mentorKeep` тоже в вид не выходит (`v.omit` — `student.ar.ts:219`): читается только `getStudentIdle`.
- «Сообщено в простой» — `sentAt` отметки; новых полей «студенту сообщено» нет: отметки и есть они. Отметки предупреждения о записи факта — Ф5.

### 5.2. Правило простоя — `StudentAr`

Одно правило на обход, сверку, `keepStudent` и чтение. `InactivityFacts` += `streamRunning: boolean` (`student.types.ts:581`).

| Вопрос | Правило |
|---|---|
| простой идёт | статус `active` и `facts.streamRunning` и не `facts.awaitsOutcome` |
| дело `studyStalled` ждёт | простой идёт и есть отметка студента |
| дело `studentIdle` ждёт | простой идёт, есть отметка ментора и «Оставить» не глушит: `mentorKeep` нет, или `until` есть и отметка ментора новее `mentorKeep.at` |
| обход: студенту | простой идёт, дней ≥ 5, отметки студента нет → отметка (`sentAt` до минуты, как сейчас) и `inactivityWarning {days}` |
| обход: ментору | простой идёт, дней ≥ 7 и (отметки ментора нет, или `mentorKeep.until ≤ at` и отметка не новее `mentorKeep.at`) → отметка и `inactivityReported {days}` |

- Методы (имена — tech-lead домена): `stalledCase(facts)`, `idleCase(facts, at)` — «ждёт ли дело»; `needsInactivityNotice`/`noticeInactivity` — по таблице, без `NOTICE_EVERY_DAYS` (уходит).
- **Почему отметка, а не дни** (план, расхождение 14): сверка (сутки и при старте) может пройти раньше обхода (19:00 UTC) — по дням она завела бы дело тихо, и «Новое дело» потерялось бы. По отметке дело «ждёт» только после обхода.
- **Повторное открытие без гонки — отметкой новее решения.** План § 3 говорил: `keepStudent` снимает отметку ментора. Бриф меняет: отметка остаётся, «ждёт» сравнивает её с `mentorKeep.at`. Иначе дело студента после «Оставить» писало бы «На 7-й день о простое узнает ментор» — ментор уже знает. Гонки нет: в день окончания срока сверка видит отметку старше решения — не ждёт; обход ставит новую отметку и публикует событие — громко. Правка плана § 3 — § 13, «Вопросы».
- **«Без срока»** (`until` нет) — дело не ждёт до сброса цепочки; после сброса новый простой с 7-го дня — новое дело (spec § 6, «Не напоминать»).
- **Сброс** — в семи местах § 3 снимаются `notices` и `mentorKeep`. Действие студента — `completeStep` (кроме `already_completed`), `startSession`, `continueSession`, `returnSession` — при непустой цепочке (`notices` не пусты или есть `mentorKeep`) публикует `studyResumed`. `activate`, `approve`, `reinstate` сбрасывают тихо: у зачисленного дел нет (простой не идёт), у заявки и выбывшего дела закрыты их событиями (`requestApproved`; `abandoned` — ниже). Ф5 добавит в «непустую цепочку» свои отметки.
- **`activate` ставит `activeSince = at`** (было — нет). **Сверка запуска** (план, расхождение 10): запуск выдаёт первый шаг в `at` каждой записи без шагов (`stream-launch.dcs.ts:46`–`:50`) — у них простой и так от запуска (`lastActivityAt` — выдача шага, `student.ar.ts:508`–`:516`). Не сдвигает у двух: (1) поток без первого шага — записи остаются `enrolled` (`stream-launch.dcs.ts:37`), их закрывает «статус `active`»; (2) зачисленный с шагами (выдача без условия статуса — «как в legacy», `:20`) — простой от старого шага; есть ли такие на проде — **не сверено** (живые данные), `activeSince` при `activate` закрывает случай без знания. Цена: `activeSince` — и граница возврата занятий (`study-session-log.ts:210`–`:218`); у зачисленного занятий нет (`STREAM_NOT_STARTED`, `student.ar.ts:957`) — без последствий.
- **`keep(until | undefined, facts, at)`** — не переход статуса (`active → active`), `change` с отказами по порядку: не `active` — `NOT_STUDYING`; ждёт итога — `AWAITS_OUTCOME`; нет отметки ментора — `IDLE_RESUMED` («снова занимается»); `studentIdle` не ждёт (решение уже принято и действует) — `ALREADY_KEPT`; иначе `mentorKeep = {at, until?}` и `mentorKept {until?}`. Отметки не трогает.

### 5.3. События и ошибки — `student.events.ts`, `student.errors.ts`

| Событие | Payload | Подпись | Кто публикует |
|---|---|---|---|
| `inactivityWarning` (имя прежнее) | `{studentId, userId, streamId, days}` | «Студент не занимается» — «один раз на простой, с 5-го дня; потребитель — дело „Учёба стоит“ студенту» | обход |
| `inactivityReported` (было `inactivityRemoveCandidate`) | `{studentId, userId, streamId, days}`, `wasWarned` уходит (карточка читает отметку студента) | «Ментору сообщено: студент не занимается» — «с 7-го дня один раз на простой и снова в срок „Оставить“; потребитель — дело ментору» | обход |
| `mentorKept` (новое) | `{studentId, userId, streamId, until?: Timestamp}` | «Ментор оставил студента в потоке» | `keepStudent` |
| `studyResumed` (новое) | `{studentId, userId, streamId}` | «Учёба возобновлена» — действие студента сбросило непустую цепочку простоя | `completeStep`, `startSession`, `continueSession`, `returnSession` |

- Переименование события — шина в процессе (`node_modules/dmg-core/docs/guides/event-reaction.md:74`, `:78`): лежащих событий нет; лог операций хранит имена как историю.
- `StudentErrors` += `AWAITS_OUTCOME` («Студент прошёл программу и ждёт итога»), `IDLE_RESUMED` («Студент снова занимается»), `ALREADY_KEPT` («Решение „Оставить“ уже принято»); `NOT_STUDYING`, `NOT_FOUND` — есть.

### 5.4. UC

**`keepStudent`** (`type: 'command'`, `callers: ['user']`, `policy: StudentPolicy.rules.canKeep` = `mentorOnly('canKeep', 'Оставить студента может только ментор потока')`):

- вход `{ streamId: F.uuid, studentId: F.uuid, remindIn?: KeepTermVo }`; `remindIn` нет — «без срока»;
- `KeepTermVo` — строка, проверка `StudyTerm.days(text, KEEP_TERM) !== undefined` (описание — до проверки, без `v.transform`/`v.trim`: JSON Schema графа их не переводит — `time-zone.screen.ts:120`–`:123`);
- `StudyTerm` (`platform/domain/src/stream/study-term.ts`, класс): `days(text, {min, max}) → number | undefined` — обрезка краёв, нижний регистр, `^\d{1,3}[dw]$`, `w` × 7, границы включительно; `KEEP_TERM = {min: 1, max: 56}` (spec К-4: 1 день — 8 недель). Ф5 зовёт его же с `{10, 90}`;
- `load`: запись (`NOT_FOUND`, если не этого потока — как `getStudentInactivity`), поток (`StreamErrors.NOT_FOUND`); контекст политики `{student, stream}`;
- `execute`: `until = remindIn ? SchoolDay(schoolZone).startOfDayAfter(at, days) : undefined` — начало дня школы: обход в 19:00 UTC — полночь школы (`inactivity-sweep.job.ts:6`, `:18`), дело откроется в начале названного дня, «напомню 27 дек.» = день `until`; `facts` — как у обхода (`StudentProgressDqs` по снимку, `stream.isRunning()`); `student.keep(until, facts, at)`;
- выход `{ until?: Timestamp }` — для заметки выхода; `errors: [NOT_FOUND, NOT_STUDYING, AWAITS_OUTCOME, IDLE_RESUMED, ALREADY_KEPT, StreamErrors.NOT_FOUND]`; `emits: [mentorKept]`.

**`getStudentIdle`** (`type: 'query'`, `callers: ['user']`, `policy: canSeeIdle` = сам студент записи или ментор потока; заменяет `getStudentInactivity`):

- вход `{ streamId, studentId }` (запись не этого потока — `NOT_FOUND`);
- выход:

```
{ studentId, userId, streamId,
  days: int,                        // inactiveDays на момент запроса
  stalled: boolean,                 // дело «Учёба стоит» ждёт (правило § 5.2)
  idle: boolean,                    // дело «не занимается» ждёт (правило § 5.2)
  studentNoticedAt?: Timestamp,     // отметка студента
  mentorNoticedAt?: Timestamp,      // отметка ментора
  keep?: { at: Timestamp, until?: Timestamp },
  progress: { completed: int, total: int },   // computeProgress
  next?: { projectId, lessonId, stepId, lessonTitle, lessonIndex } }  // текущий шаг живой записи
```

- одно чтение на карточку и на «Новое дело» обоих видов; лаг состава потока не считает (в отличие от `getStudentProgress` — бриф Ф2 § 5.6);
- почему не расширить `getStudentInactivity`: он `allowAll`, а «дело со статусом» читается с политикой исполнителя (D-OS-19, контракт п. 3); после ухода экрана кандидата у него нет потребителя. Дни остаются публичными в составе потока (`LagInfo`), правило 2026-11-28 не задето.

### 5.5. Виды, конверт, реакции, сверка

- `STREAM_TASK_KINDS` += `studyStalled: 'stream.studyStalled'`, `studentIdle: 'stream.studentIdle'`; `StreamTaskRefs.studyStalled` и `.studentIdle` = `v.object({ studentId: F.uuid('записи студента'), userId: F.uuid('студента'), streamId: F.uuid('потока') })`. Ключ — `studentId`.
- **Конверт одним правилом** — `StudentIdleTasks` (`platform/domain/src/stream/student-idle-tasks.ts`): `stalled(refs)` → `{key: studentId, refs, executorIds: [userId]}`; `idle(refs, mentorId)` → `{…, executorIds: [mentorId]}`.
- **ER «открыть»**: `openStudyStalledTask` на `inactivityWarning` → `openTasks` (громко); `openStudentIdleTask` на `inactivityReported` → поток (`findById`, нет — `warn` и `ok`) → `openTasks` ментору (громко). Повтор в срок «Оставить» — новая задача после закрытой: новое «Новое дело» (бриф Ф2 § 5.1).
- **ER «закрыть»** `closeIdleTasks` — `on: [studyResumed, abandoned, completed, programFinished, mentorKept]`, `calls: [CloseTasksUcDef]`:

| Событие | `stream.studyStalled` | `stream.studentIdle` |
|---|---|---|
| `studyResumed` | `done` | `cancelled` |
| `abandoned` | `done`, если `who: 'self'`; иначе `cancelled` | `cancelled` |
| `completed`, `programFinished` | `cancelled` | `cancelled` |
| `mentorKept` | — | `done` |

- **Сверка** — `SyncStudentTasksJob` += два вида: записи `findStudying()` (D-87, уже есть) и их потоки одним `findByIds`; `facts` — как у обхода; `stalledCase` → `{...StudentIdleTasks.stalled(refs), since: studentNoticedAt}`, `idleCase` → `{...idle(refs, mentorId), since: mentorNoticedAt}`; поток не найден — пропуск. Описание и подпись Job — «…заявки в поток и дела простоя».
- **Обход** — `InactivitySweepJob`: `facts.streamRunning = stream?.isRunning() ?? false`; `emits: [inactivityWarning, inactivityReported]`; описание — «один раз на простой; только записи, которые учатся в идущем потоке».
- Регистрация — `StreamModuleDef.reactions`, `.useCases`, `.jobs`; связей модулей не добавляется (`dependsOn` уже с `TaskModuleDef`).

### 5.6. Вклад ментора `studentIdleTask` (`streams`, `keep-student/`)

`key: STREAM_TASK_KINDS.studentIdle`, `reads: [GetStudentIdleUcDef, GetStreamUcDef, GetUsersByIdsUcDef]`.

| Текст | Шаблон (spec SC-2, SC-10) |
|---|---|
| `title` | «🛑 {name} не занимается {days} дн. в потоке «{streamTitle}»» |
| `lines` | «Рекомендую связаться и спросить, как дела и нужна ли помощь.» · «📊 Пройдено шагов: {completed} из {total}» · «{stalledLine}» («📨 Дело «Учёба стоит» у студента с 10 дек.»; отметки нет — пусто) · «{keepLine}» («🤝 Решение «Оставить»: 13 дек.»; решения нет — пусто) |
| `notice` | «{noticeLine}»: первый раз — «{name} не занимается {days} дн. в потоке «{streamTitle}»»; после «Оставить» — «{name} всё ещё не занимается в потоке «{streamTitle}» — {days} дн. Напоминаю в выбранный тобой срок» |

| Вариант | Вид | «что будет» |
|---|---|---|
| `keep` «🤝 Оставить» | переход на `keepStudent {streamId, studentId}` (`start` сторис `keepStudent` своего модуля — UI-03) | «выберешь, когда напомнить; студент узнает, что остаётся в потоке» |

- **Код:** `refs` по схеме → `getStudentIdle`; `idle: false` → «дела нет»; отказы `ACCESS_DENIED`, `UNAUTHORIZED`, `StudentErrors.NOT_FOUND` → «дела нет» (урок Ф2); прочий отказ и отказ `getStream` → бросок; имя — `getUsersByIds`, нет — «Студент» (`NO_NAME`, `frontend/streams/logic/src/decide-enrollment-request/enrollment-requests.scode.ts:28`). `take: {who: userId, since: mentorNoticedAt}`. Даты строк — только на экране (`host === 'screen'`, зона — `context.timeZone`, как `my-tasks.scode.ts:93`); на уведомлении строки не нужны — пусто.
- Совет «Рекомендую связаться…» — константа `platform/ui/src/streams/shared/idle-data.ts` (D-OS-20: Ф5 скажет его же ментору в предупреждении).

### 5.7. Сторис и экран «Оставить» (`streams`, `keep-student/`)

- Сторис `keepStudent`: `start: KeepStudentScreenDef`, `screens: [KeepStudentScreenDef]`, исход `kept` — выходы экрана `keptUntil`, `keptQuiet`, `after` — `back` (умолчание; D-UI-96): верх пути — «Мои задачи», перечитаны, заметка выхода над следующей карточкой.
- Экран `keepStudent {streamId, studentId}` (`params` — `v.strictObject`), `reads: [GetStudentIdleUcDef, GetUsersByIdsUcDef]`. Данные — `name`, `state: 'open' | 'resumed' | 'left' | 'awaitsOutcome' | 'kept'` (из `getStudentIdle`: `idle`, статус записи и отметки; отказ чтения `ACCESS_DENIED`/`NOT_FOUND` — `left`).
- Текст (spec SC-2, шаг 2): «🤝 Когда напомнить, если учёба так и будет стоять?» / «Свой срок — напиши сообщением: 5d — пять дней, 2w — две недели.»
- Действия (образец — экран пояса, без строк: выбор фиксированный):

| Действие | Подпись | Вход UC |
|---|---|---|
| `week` | «Через неделю» | `remindIn: '1w'` |
| `twoWeeks` | «Через две недели» | `remindIn: '2w'` |
| `silent` | «🔕 Не напоминать» | без `remindIn` |
| `write` (`primary`) | «✍️ Свой срок» | `remindIn` — текст; `v.transform(trim)` после описания и `v.check` по `KeepTermVo` с текстом «Такой срок не подходит — напиши число и букву: 5d — пять дней, 2w — две недели. Можно от 1d до 8w.» — шаг ждёт ввод снова (spec SC-2, шаг 4) |

- Доступность: все четыре — только при `state: 'open'`; иначе вместо вопроса строка состояния и только «Назад» беседы: `resumed` — «ℹ️ Решать уже не нужно: студент снова занимается.»; `left` — «ℹ️ Решать уже не нужно: студент больше не учится в потоке.»; `awaitsOutcome` — «ℹ️ Решать уже не нужно: программа пройдена, студент ждёт итога.»; `kept` — «ℹ️ Это дело уже решено.».
- Ответ UC → выход: `until` есть — `keptUntil` «✅ {name} остаётся в потоке. Не начнёт заниматься — напомню {date}.» (`date` — день `until` по зоне человека); нет — `keptQuiet` «✅ {name} остаётся в потоке. Напоминать не буду. Вернётся к учёбе и снова не будет заниматься неделю — придёт новое дело.»
- `catches`: `IDLE_RESUMED`, `NOT_STUDYING`, `AWAITS_OUTCOME`, `ALREADY_KEPT`, `StudentErrors.NOT_FOUND` — экран остаётся, перечитывается и показывает своё состояние (без отдельной заметки — строка состояния и есть ответ). `ACCESS_DENIED` — не перехватывается: исполнитель дела — ментор потока, смены ментора нет (бриф Ф2 § 5.5).
- «Назад» беседы — к карточке без решения (spec SC-2, шаг 4).

### 5.8. Уведомление «Ментор оставил тебя» (`streams`, `keep-student/student-kept.notification.ts`)

- `event: StudentEvents.mentorKept`, `recipients: { from: 'payload', fields: ['userId'] }`, `reads: [GetStreamUcDef, GetStudentIdleUcDef]`.
- Текст (spec SC-6): «🤝 Ментор оставил тебя в потоке «{streamTitle}».» / «Если что-то мешает учиться — скажи ему.» Ссылка «▶️ К учёбе»: `studyStep` текущего шага (`next` чтения — от имени студента), шага нет — хаб `studyHub` (оба — `start` сторис `learning`: UI-36). `links: () => [StudyStepScreenDef, StudyHubScreenDef]`.

### 5.9. Вклад студента `studyStalledTask` и сторис `resumeStudy` (`learning`)

`key: STREAM_TASK_KINDS.studyStalled`, `reads: [GetStudentIdleUcDef, GetStreamUcDef]`, вариант-решение — `DropStudentUcDef`.

| Текст | Шаблон (spec SC-5, SC-10) |
|---|---|
| `title` | «⏸ Учёба в потоке «{streamTitle}» стоит {days} дн.» |
| `lines` | «Если сейчас не до неё — это нормально: можно покинуть учёбу и вернуться потом в другой поток.» · «{mentorLine}»: отметки ментора нет — «На 7-й день о простое узнает ментор — может написать тебе и спросить, нужна ли помощь.», есть — «Ментор уже знает о простое — может написать тебе и спросить, нужна ли помощь.» · «📍 Следующий шаг: «{lessonTitle}» (урок {lessonIndex})» (`next` нет — пусто) |
| `notice` | «учёба в потоке «{streamTitle}» стоит {days} дн.» |

| Вариант | Вид | «что будет» | Прочее |
|---|---|---|---|
| `study` «▶️ К учёбе» | переход на `studyStep {streamId, projectId, lessonId, stepId}` из `next` | «откроется твой шаг, продолжишь с того же места» | `next` нет — вариант скрыт |
| `drop` «🚪 Покинуть учёбу» | решение `DropStudentUcDef {streamId, studentId}` | «учёба в этом потоке закончится, прогресс сохранится; ментор узнает об этом от тебя» | `confirm` — общий с карточкой потока (вынос из `stream-card.screen.ts:174`–`:178` в `platform/ui/src/streams/shared/idle-data.ts`); `done` — «🚪 Ты покинул учёбу в потоке «{streamTitle}». Прогресс сохранён, ментору придёт уведомление. Захочешь вернуться: в этот поток — напиши ментору, в другой — открой курс и выбери поток.»; `catches` `NOT_STUDYING`, `StudentErrors.NOT_FOUND` → «ℹ️ Решать уже не нужно: учёба в этом потоке уже закончилась.» |

- **Код:** как у вклада ментора; `stalled: false` → «дела нет»; `take: {}` — дело о себе, без «о ком» и «⏳ Ждёт» (spec SC-5). Дело уходит, когда студент начал занятие или отметил шаг (`studyResumed`), а не от нажатия «К учёбе» (spec SC-5, шаг 2); после «К учёбе» и «Назад» карточка та же.
- **Сторис `resumeStudy`** — `label` «К учёбе», `start: StudyStepScreenDef`, `screens: [StudyStepScreenDef, StepDoneScreenDef]` (`complete` шага ведёт на `stepDone` — общая сторис нужна, UI-03), `leads: [MyStudyStoryDef]` (`end`, `toStudy` шага и `stepDone` ведут на `studyHub` — `start` `myStudy`; это же подтверждает связь, UI-24). Выходов нет.
- **Перенос:** `study-step.screen.ts`, `step-done.screen.ts` → `platform/ui/src/learning/shared/` (экран двух сторис — в `shared/`); `myStudy` включает их по-прежнему. Концепция `learning.md` § 2 — «четыре сторис».
- Зачем новая сторис, а не переход на хаб: вариант вклада ведёт только на `start` сторис своего модуля (UI-03, `node_modules/dmg-ui/docs/reference/rules.md:21`), `start` «Моей учёбы» — хаб; К-5 требует «к текущему шагу» (план, расхождение 4).

### 5.10. Регистрация и генератор

```bash
bunx dmg-core gen uc stream.student keep-student --write        # форма — node_modules/dmg-core/docs/reference/gen.md, не сверено
bunx dmg-core gen er stream.student open-study-stalled-task --calls task.openTasks --write
bunx dmg-core gen er stream.student open-student-idle-task --calls task.openTasks --write
bunx dmg-core gen er stream.student close-idle-tasks --calls task.closeTasks --write
bun run gen plug streams keep-student student-idle-task tasks/shared/task-kind
bun run gen plug learning resume-study study-stalled-task tasks/shared/task-kind
bun run gen story streams keep-student
bun run gen screen streams keep-student keep-student
bun run gen notification streams keep-student student-kept
bun run gen story learning resume-study
```

Аргументы UI — `node_modules/dmg-ui/docs/guides/gen-kinds.md`; ER — бриф Ф2 § 5.7 (та же форма). Перенос экранов — руками, импорты по поиску `git grep -n "my-study/study-step.screen\|my-study/step-done.screen" -- platform frontend runners`.

### 5.11. Новая форма для потребителей — таблица отказов

Новых форм объявления для потребителей пакета нет; новый ввод человека — срок.

| Неверный ввод | Отказ или итог | Где ловится |
|---|---|---|
| `0d`, `9w`, `57d`, `5`, `d5`, `1.5w`, `5 d`, пусто | «Такой срок не подходит — …», шаг ждёт ввод, UC не вызван | проверка входа экрана (Э-4) и `StudyTerm` (Д-1) |
| ` 5d `, `5D`, `05d` | принят: 5 дней | `StudyTerm` (Д-1) |
| `remindIn` в обход экрана (CLI, бот) не по формату | отказ входа UC | схема UC — тест домена Д-1 на `KeepTermVo` |
| вид дела без вклада в наборе | карточка «реши по сообщению» (Ф1) | не случай фазы |

## 6. Сохраняемое поведение

Эталон — код на `5b933b874` и его тесты.

1. Пороги 5 и 7 дней от начала простоя, «полные дни» (`inactiveDays`), ждущему итога — ничего, выданные отметки остаются (`student.ar.test.ts:1395`–`:1425`).
2. Сброс отметок действиями студента, одобрением и возвратом (`student.ar.test.ts` — describe сброса); отсчёт от `activeSince` после одобрения и возврата.
3. «Покинуть учёбу» на карточке потока, прощание `streamLeft`, уведомление ментору о самовыходе (`student-left`).
4. Экран итога и «⛔ Снять с учёбы» на нём, «Ты снят…» (`mentoring.e2e.test.ts:161`; уходят в Ф5).
5. Занятие, шаг учёбы, «Моя учёба»: тексты, кнопки, переходы (`learning-step.e2e.test.ts`, `study-hub.e2e.test.ts`); экраны `studyStep`, `stepDone` после переноса — те же снимки.
6. Дела Ф1–Ф3, «Новое дело», сверки организаторов, анкет и заявок.

## 7. Случаи

**Порядок работы.** Домен — по одному (новое поведение), красный → зелёный на каждый Д-*, П-*. UI — пачкой, как Ф1–Ф3: 1) базовая линия — `bun test runners/bot/tests/e2e/tasks.e2e.test.ts runners/bot/tests/e2e/streams-inactivity.e2e.test.ts` зелёные; 2) красные Е-*, вклады, экран, уведомление; 3) код; 4) удаление ушедшего; 5) снимки, документы.

### Домен потоков — Ar, правило, срок

*От очевидного к неочевидному.*

- Д-1 (`study-term.test.ts`, `test.each`). `5d`→5, `2w`→14, `1d`→1, `8w`→56, ` 5d `→5, `5D`→5, `05d`→5; `0d`, `9w`, `57d`, `5`, `d5`, `1.5w`, `5 d`, `''` → `undefined`; границы — параметр (`{10, 90}`: `9d`, `91d`, `13w` — нет; `10d`, `90d` — да — проверка, что Ф5 возьмёт тот же разбор). Схема `KeepTermVo` — `safeParse` двух строк (одна да, одна нет).
- Д-2 (Ar). Обход: 5-й день — отметка студента и `inactivityWarning`; 6-й — ничего; 7-й — отметка ментора и `inactivityReported {days: 7}`; 9-й, 11-й — ничего (повтора нет).
- Д-3 (Ar). Простой не идёт: `enrolled` (в том числе с прежними отметками — тихо, без изменений), поток не идёт (`streamRunning: false`), ждёт итога, `abandoned`, `requested` — `needsInactivityNotice` ложь, `noticeInactivity` — без событий и без изменений.
- Д-4 (Ar). `stalledCase`/`idleCase`: нет отметки — не ждёт (сверка в день порога раньше обхода не заведёт дело); отметка есть — ждёт; поток не идёт или ждёт итога — не ждёт.
- Д-5 (Ar, `keep`). С отметкой ментора: `until` — `mentorKeep {at, until}`, `mentorKept {until}`, отметки не тронуты; без срока — `mentorKeep {at}`, событие без `until`; после — `idleCase` ложь.
- Д-6 (Ar, `keep`, `test.each` по порядку отказов). `abandoned`/`enrolled` → `NOT_STUDYING`; ждёт итога → `AWAITS_OUTCOME`; отметки ментора нет → `IDLE_RESUMED`; уже оставлен (до срока) → `ALREADY_KEPT`; отказ — без изменений и событий.
- Д-7 (Ar, срок). Оставлен до `T`: обход в `T − 1 мин` — ничего; в `T` — новая отметка ментора (`sentAt` = `T` до минуты) и `inactivityReported`; `idleCase` до обхода в `T` — ложь (сверка раньше обхода в день срока не заведёт дело), после — истина; `stalledCase` всё время истина.
- Д-8 (Ar, без срока). Обход через 30 дней — ничего; шаг студента → сброс, `studyResumed`; ещё 7 дней — новая отметка ментора и `inactivityReported` (новый простой — новое дело).
- Д-9 (Ar, сброс). `completeStep`, `startSession`, `continueSession`, `returnSession` (`test.each`) при отметке студента или при `mentorKeep` → `notices` пусты, `mentorKeep` нет, `studyResumed`; при пустой цепочке — без `studyResumed`; `completeStep` → `already_completed` — без изменений.
- Д-10 (Ar). `activate`, `approve`, `reinstate` с прежними отметками и `mentorKeep` (`test.each`) — снимают их без `studyResumed`; `activate` ставит `activeSince = at`: зачисленный с выданным давно шагом после запуска — 0 дней простоя.
- Д-11 (Policy, `student.policy.test.ts`). `canKeep`: ментор потока — да; ментор другого потока, сам студент, администратор `userSubject({uuid, roles: ['ADMIN']})` (урок ревью Ф3, S1), гость — нет. `canSeeIdle`: сам студент, ментор потока — да; другой студент, ментор другого потока, администратор с ролью — нет.
- Д-15 (`student.state.test.ts`, данные). Старая запись → разбор: без `mentorKeep`, с прежними `notices` обоих видов — читается, правило § 5.2 видит отметки. Новая запись → прежняя форма: запись с `mentorKeep` разбирается схемой без поля (копия прежней `StudentState` в тесте или `v.omit`) — успех, поле отброшено, `notices` целы (вывод спайка § 10 — тестом).

### Домен потоков — UC, ER, Job, репозиторий

- Д-12 (Job обхода, `inactivity-sweep.job.test.ts`). Две записи в двух идущих потоках, 5-й день → два `inactivityWarning` (T-DEBT-27: мутация `findByIds(streamIds.slice(0, 1))` краснеет — второй поток не найден, простой не идёт); запись в потоке в наборе и зачисленная — ничего; поток завершён — ничего; повтор прогона в тот же день — ничего.
- Д-13 (UC `keep-student.uc.test.ts`). Ментор, `remindIn: '1w'` → `until` = начало дня школы через 7 дней (зона `Asia/Oral` фикстуры), событие `mentorKept`; без `remindIn` — без `until`; запись чужого потока — `NOT_FOUND`; не ментор — `ACCESS_DENIED`, запись не тронута; `remindIn: '9w'` — отказ входа; отказы Д-6 доходят кодами.
- Д-14 (UC `get-student-idle.uc.test.ts`). Студент и ментор читают одно и то же; чужой — `ACCESS_DENIED`; запись другого потока — `NOT_FOUND`; `stalled`/`idle`, отметки, `keep`, `progress`, `next` по фикстуре; ждущему итога — `stalled: false`, `idle: false`.
- П-1 (ER `open-study-stalled-task`). `inactivityWarning` → `openTasks { kind: 'stream.studyStalled', key: studentId, refs, executorIds: [userId] }` без `quiet`.
- П-2 (ER `open-student-idle-task`). `inactivityReported` → `openTasks` ментору потока без `quiet`; потока нет — вызова нет, `ok`; отказ `openTasks` — ответ реакции.
- П-3 (ER `close-idle-tasks`, `test.each` по таблице § 5.5). Каждое событие — вызовы `closeTasks` с видом, ключом и исходом; `mentorKept` не закрывает дело студента; `abandoned {who: 'mentor'}` — `cancelled` у обоих.
- П-4 (Job `sync-student-tasks`). Учащийся с отметкой студента — дело `studyStalled`, `since` — отметка; с отметкой ментора — дело `studentIdle` ментору потока, `since` — отметка; без отметок (6-й день) — дел нет; оставлен до будущего — `studentIdle` нет; оставлен, срок вышел, отметка старше решения — нет; зачисленный с прежними отметками, запись в потоке в наборе, ждущий итога — нет; заявки — по-прежнему (П-3 Ф2); три вида одним прогоном, отказ одного не останавливает другие.
- П-5 (общее правило). Конверт `StudentIdleTasks` — ветки в П-1, П-2, П-4, отдельного теста нет (образец Ф2, П-5).

### Код UI — `RuntimeKit`

*Вклад ментора (`student-idle-task.pcode.test.ts`, `TaskCaseHost`).*

- З-1. `idle: true`: `title`, четыре строки, `notice` первого раза; `take {who: userId, since: mentorNoticedAt}`; вариант «🤝 Оставить — выберешь, когда напомнить; …».
- З-2. После «Оставить» (`keep.until` в прошлом): строка «🤝 Решение «Оставить»: 13 дек.», `notice` «… всё ещё не занимается … Напоминаю в выбранный тобой срок».
- З-3. Нет отметки студента — строки «📨» нет; профиля нет и отказ `getUsersByIds` (`test.each`) — «Студент».
- З-4. `idle: false`; `ACCESS_DENIED`; `UNAUTHORIZED`; `NOT_FOUND` → дела нет; `refs` не по схеме — дела нет, чтений нет.
- З-5. Прочий отказ `getStudentIdle`; отказ `getStream` → бросок в `kit.faults`.
- З-6. «🤝 Оставить» → адрес `keepStudent {streamId, studentId}`, UC не вызван.
- З-7. `host: 'notification'` — строки с датами пусты, `notice` есть.

*Вклад студента (`study-stalled-task.pcode.test.ts`).*

- З-8. `stalled: true`, отметки ментора нет: строки, «На 7-й день…», «📍 Следующий шаг: «…» (урок N)»; `take {}`; есть отметка — «Ментор уже знает…».
- З-9. «▶️ К учёбе» → адрес `studyStep` из `next`; `next` нет — вариант скрыт.
- З-10. «🚪 Покинуть учёбу» — сначала подтверждение (общий текст с карточкой потока); «Да» → `dropStudent {streamId, studentId}`, заметка `done`; `NOT_STUDYING`, `NOT_FOUND` → «ℹ️ Решать уже не нужно: …».
- З-11. «Дела нет» и бросок — как З-4, З-5.

*Экран «Оставить» (`keep-student.scode.test.ts`).*

- Э-1. `open`: текст вопроса, четыре действия; «Через неделю» → `keepStudent {…, remindIn: '1w'}`, выход `keptUntil` с датой по зоне человека; «Через две недели» — `'2w'`; «🔕 Не напоминать» — без `remindIn`, выход `keptQuiet`.
- Э-2. `write` «12d» → `remindIn: '12d'`; « 3W » → принят.
- Э-3. Состояния `resumed`, `left`, `awaitsOutcome`, `kept` (`test.each`) — строка состояния, действий нет.
- Э-4. `write` «0d», «9w», «5», «d5» (`test.each`) — замечание у поля с текстом подсказки, UC не вызван.
- Э-5. Отказы UC из `catches` → экран остаётся, перечитан, показывает состояние.

*Уведомление «Ментор оставил тебя» (`student-kept.ncode.test.ts`).*

- Н-1. Название потока от имени получателя; ссылка — `studyStep` текущего шага; `next` нет или отказ чтения простоя — `studyHub`.

*Снимки — превью бота.* Уходят 11 примеров (`removeCandidate` ×5, `studyStalled` ×2, `candidateNotice` ×4). Новые: `keepStudent` — `open`, `long` (длинное имя), `resumed`, `left`, `awaitsOutcome`, `kept`; `studentKept` — `withStep`, `toHub`, `long`. Ревьюер читает diff `.snap`; снимки `studyStep`, `stepDone` не меняются (перенос).

### e2e (`runners/bot/tests/e2e/streams-inactivity.e2e.test.ts` — переписывается, мир `streams-inactivity-e2e`)

Уровень — путь человека сквозь сборку: обход → событие → реакция → «Новое дело» → вклад → переход в чужую сторис → решение → закрытие. Мир — Андрей (`f0f0…`, `active`, шаг выдан за 15 дней до якоря) в идущем «JS Core — Поток 2», ментор Алексей (1004) (`runners/bot/tests/worlds/core-education.ts:489`–`:500`, `:553`–`:566`; часы — `FIFTH_DAY`, `streams-inactivity.e2e.test.ts:46`).

- **Е-1. 5-й день, студент.** Обход → Андрею ровно одно «📋 Новое дело: учёба в потоке «JS Core — Поток 2» стоит 5 дн.» (после `QUIET_MS`; «Учёба стоит … ментор может снять» нет) → «▶️ К задаче» → «⏸ Учёба в потоке … стоит 5 дн.», «На 7-й день…», строки «▶️ К учёбе — …», «🚪 Покинуть учёбу — …»; **ряды** `[[▶️ К учёбе, 🚪 Покинуть учёбу], [↩️ Главное меню]]` (`rowsOf`; без «👤 Профиль» — дело о себе) → «▶️ К учёбе» → шаг занятия с «▶️ Начать занятие» → «Назад» → карточка та же (дело уходит не от нажатия) → снова «▶️ К учёбе» → «▶️ Начать занятие» → «📋 Мои задачи» из меню → «Ничего не ждёт» (`studyResumed` закрыл дело; ждать доставки — `waitUntil`).
- **Е-2. 5-й день, «Покинуть учёбу» с карточки.** → подтверждение «Покинуть учёбу?» → «Да» → «🚪 Ты покинул учёбу в потоке …» и «Ничего не ждёт» → ментору — «покинул учёбу» (прежнее уведомление `student-left`, как сейчас); запись `abandoned`.
- **Е-3. 7-й день, ментор, «Оставить» с датой.** Часы +2 дня, обход → ментору одно «📋 Новое дело: Андрей не занимается 7 дн. в потоке «JS Core — Поток 2».» («Кандидат на снятие» нет) → «▶️ К задаче» → «🛑 Андрей не занимается 7 дн. …», «Рекомендую связаться…», «📊 Пройдено шагов: …», «📨 Дело «Учёба стоит» у студента с …», «👤 Кто:», «⏳ Ждёт: с сегодня», «🤝 Оставить — …»; ряды `[[🤝 Оставить], [👤 Профиль], [↩️ Главное меню]]` → «🤝 Оставить» → вопрос срока; ряды экрана — закрепить фактические (`rowsOf`; spec SC-2 — «Через неделю», «Через две недели» одним рядом, «🔕 Не напоминать» — вторым; расхождение раскладки — вопрос ux, § 13) → «Через неделю» → «✅ Андрей остаётся в потоке. Не начнёт заниматься — напомню <дата>.» и «Ничего не ждёт» → Андрею одно «🤝 Ментор оставил тебя в потоке «JS Core — Поток 2».» с «▶️ К учёбе» → нажатие → шаг занятия. Карточка Андрея «Учёба стоит» — на месте, строка «Ментор уже знает о простое…».
- **Е-4. Срок «Оставить» настал.** После Е-3: `world.restart()` в день до срока (сверка при старте) — «Нового дела» нет; часы — до дня срока, обход → ментору одно «📋 Новое дело: Андрей всё ещё не занимается … Напоминаю в выбранный тобой срок.» → карточка со строкой «🤝 Решение «Оставить»: …».
- **Е-5. Свой срок и неверный ввод.** На вопросе срока: «9w» → «Такой срок не подходит — напиши число и букву: …» и тот же вопрос, запись без `mentorKeep`; «Назад» → карточка дела (решения нет); «🤝 Оставить» → «12d» → заметка с датой через 12 дней.
- **Е-6. «🔕 Не напоминать».** → «✅ Андрей остаётся в потоке. Напоминать не буду. …»; часы +30 дней, обход — ментору «Нового дела» нет (обход 19:00 UTC в мире — через `world.app.runJob`).
- **Е-7. Сверка не дублирует.** После Е-1 (до занятия) — `world.restart()` → второго «Нового дела» нет, «📋 Мои задачи (1)» в меню у Андрея.
- **Е-8. Лежащий снимок на экране кандидата** (данные — § 10). Снимок беседы ментора с верхом пути `removeCandidate {streamId, studentId}` — подмена между остановкой и стартом (`rewriteSnapshot`, как Е-1 Ф1, Е-6 Ф2) → любое сообщение → «Прежний экран не восстановлен — начнём сначала.» и главное меню (`node_modules/dmg-ui/packages/chat-ui/src/conversation/conversation-screens.ts:230`–`:235`, `conversation.const.ts:173`: отказ `restore` по любой причине, в том числе `unknownScreen` — `node_modules/dmg-ui/packages/core/src/runtime/screen-runtime.ts:73`–`:78`); `markAbandoned` не вызван. Кнопка-ссылка лежащего «Кандидат на снятие» → ответ — закрепить фактический («Эта кнопка устарела.» / «Ссылка не найдена.», `conversation.const.ts:172`, `:179`; **не сверено**, какой), без сбоя и без вызова домена.

**Е-* в `tasks.e2e.test.ts`** — не нужны: «Новое дело», «▶️ К задаче», чужой ключ закреплены Ф2 (Е-1…Е-5 Ф2) и от вида не зависят.

**Не проверяем повторно:** разбор срока по всем строкам — в Д-1, на экране — Э-4, в e2e — одна неверная строка; права — Д-11, Д-13, Д-14 (e2e права не гоняет); тексты карточек дословно — тесты вкладов и снимки; доставку «Нового дела» по `task.task.opened` — Ф2; «дела нет» на устаревшем вкладе — З-4, З-11.

**Пересмотр тестов** (TST-08; урок ревью Ф1–Ф3 «что защищал → где покрыто»):

| Уходит | Что защищал | Где покрыто |
|---|---|---|
| `student.ar.test.ts` — повтор «через 2 дня» (`:1339`–`:1360`), `wasWarned` (`:1296`–`:1337`) | период повтора, признак в событии | поведение уходит; «один раз» — Д-2; «сообщено ли студенту» — отметка, З-1 |
| `inactivity-sweep.job.test.ts` — «5 дней без шагов (от enrolledAt)» `:49` | зачисленный получает предупреждение | поведение меняется: Д-3, Д-12 (зачисленному — ничего) |
| `inactivity-sweep.job.test.ts` — повтор `:76`–`:95` | расписание повтора | Д-2, Д-12 |
| `get-student-inactivity.uc.test.ts` | дни на момент запроса; чужая запись — `NOT_FOUND` | Д-14 |
| `candidate-notice.ncode.test.ts`, `study-stalled.ncode.test.ts`, `remove-candidate.scode.test.ts` | имя и поток от получателя; ссылки; права и «уже не учится» на экране кандидата | З-1…З-11, Н-1; снятие ментором — Ф5 |
| `streams-inactivity.e2e.test.ts:77` | «Учёба стоит» → карточка потока с «Покинуть учёбу» | Е-1, Е-2 |
| `streams-inactivity.e2e.test.ts:88` | снятие с экрана кандидата: студенту ровно одно «Ты снят», ментору «покинул» нет | путь кандидата уходит; снятие с экрана итога и «ровно одно» — `mentoring.e2e.test.ts:161`–`:186`; адресаты по причине — `abandonment-recipients.dqs.test.ts` (до Ф5) |

Прочие тесты затронутых модулей — без удаления; удалённое сверх таблицы — строкой в сдаче.

## 8. Критерии приёмки фазы

Ожидаемые итоги «было» — прогоны на `5b933b874`.

1. `bun run check` — зелёный.
2. Тесты домена Д-1…Д-14, П-1…П-4: пороги 5 и 7 по одному разу; сверка раньше обхода в день порога и в день окончания «оставлен до» дело не открывает (Д-4, Д-7, П-4), «Новое дело» приходит от обхода; зачисленный в незапущенный поток с прежней отметкой — ни дел, ни событий (Д-3, П-4); «оставлен до» глушит и открывает снова в срок (Д-7, Е-4); «без срока» — до нового простоя (Д-8, Е-6); `studyResumed` — только при непустой цепочке (Д-9); срок — `5d`, `2w`, `1d`, `8w` принимаются, `0d`, `9w`, `5`, `d5` — отказ с подсказкой, ввод ждёт снова (Д-1, Э-4, Е-5); прежняя схема записи разбирает новую запись (§ 10, тест Д-15).
3. `bun test runners/bot/tests/e2e/streams-inactivity.e2e.test.ts` — Е-1…Е-8 зелёные; `tasks.e2e.test.ts`, `mentoring.e2e.test.ts`, `learning-step.e2e.test.ts`, `study-hub.e2e.test.ts` — зелёные.
4. `git grep -n -i "кандидат на снятие" -- platform frontend` — пусто (было: 21 строка — та же команда с `| wc -l` на `5b933b874`).
5. `git grep -n -E "ManageStreamStoryDef|RemoveCandidateScreenDef|CandidateNoticeNotificationDef|StudyStalledNotificationDef|GetStudentInactivityUcDef|inactivityRemoveCandidate|NOTICE_EVERY_DAYS" -- platform frontend backend runners ':!*.snap' ':!runners/bot/tests/fixtures'` — пусто.
6. `git grep -l "PlugDef.define" -- platform` — 6 файлов (было 4; + `student-idle-task.plug.ts`, `study-stalled-task.plug.ts`).
7. `bun run arch:check` — 0; правила фазы: MAN-06, MAN-08, MAN-12 (переходы статусов без изменений), UI-03, UI-07, UI-24, UI-25, UI-35, UI-36, UI-37, UI-44, TST-08, TST-09, D-OS-20, D-OS-22, NM-01.
8. `bun run docs:check`, `bunx dmg-core docs --check`, `bun run docs:gen:check` — зелёные; документы § 9.
9. T-DEBT-27: пункт `inactivity-sweep.job.ts:35` удалён из записи, Д-12 краснеет на мутации `findByIds(streamIds.slice(0, 1))` (сверка мутацией — в сдаче).
10. Вклады читают простой одним чтением с политикой: `git grep -n "GetStudentProgressUcDef" -- platform/ui/src/streams/keep-student platform/ui/src/learning/resume-study` — пусто.

## 9. Документы

Места — тем же поиском, что в § 2. Правило простоя (отметка, один раз, «Оставить», без простоя до запуска) живёт в `platform/domain/docs/stream.md` § 6; остальные — ссылкой.

| Документ | Что |
|---|---|
| `platform/domain/docs/stream.md` | § 6 `:73` — абзац «Бездействие» заново: только идущий поток и запись «учится»; с 5-го дня студенту — дело «Учёба стоит», с 7-го ментору — «не занимается», по разу на простой; «Оставить» со сроком или без, повтор в срок; отметки и «оставлен» снимает действие студента, `studyResumed`; «снимает студента» — убрать (снятие с экрана итога — Ф5); § 2 `:17`, `:27` — «активен с» ставит и запуск; `:39` — «ментору „кандидат на снятие“» → «ментору „не занимается“»; § 11 — новые файлы |
| `platform/domain/docs/task.md` | § 1 — виды и у студента; список видов — `stream.studyStalled`, `stream.studentIdle` |
| `platform/ui/docs/streams.md` | `:36` — `manageStream` убрать, `keepStudent` — вход только с карточки дела; `:54` — вклад `studentIdleTask`; `:60` — «разбор бездействующего» убрать, «⛔ Снять с учёбы» на итоге — до Ф5; § 6 — уведомление `studentKept`, ссылка в `learning` |
| `platform/ui/docs/learning.md` | § 2 — четыре сторис: `resumeStudy` (`start` — шаг занятия, вход — дело «Учёба стоит» и «Ментор оставил тебя»), шаг занятия и итог шага — в `shared/`; § 7 — вклад `studyStalledTask` в «Мои задачи» |
| `platform/ui/docs/tasks.md` | § 5 «Кто что приносит» — `studentIdleTask` (`streams`), `studyStalledTask` (`learning`) |
| `platform/ui/docs/mentoring.md` | `:17` — «кандидат на снятие» → «дело „не занимается“ и „Оставить“ (вклад в „Мои задачи“)»; `:50` — студент, который не занимается, — уже дело (Т3 Ф4); итог, отзыв — дальше |
| `docs/roadmap/tasks-system.md` | `:60`–`:76` — сценарий «ментор снимает кандидата» → «студент не занимается»: дела студенту и ментору, «Оставить» со сроком, без «Снять»; `:110` — вопрос 6 закрыт: дело живёт до сброса цепочки или «Оставить» |
| `docs/product/about/voice.md:35` | из «Ещё нет в боте» убрать «кнопок под «учёба стоит», срока у «Оставить»» |
| `docs/decisions.md`, D-OS-19 | п. 3 контракта — образец «чтение дела со статусом» дополнить «простой — `getStudentIdle` (сам студент или ментор)»; подпись — «architect (дела простоя, Т3 Ф4), 2026-12-…» |
| `docs/roadmap/debt/product.md`, D-DEBT-52 | «Суть»: убрать `study-stalled.view.ts:18`, `candidate-notice.notification.ts:28`, `remove-candidate.screen.ts:45`, `manage-stream.story.ts:14` (ушли в Т3 Ф4); остальное — до Ф5, Ф7 |
| `docs/roadmap/debt/tests.md`, T-DEBT-27 | пункт `backend/stream/src/student/job/inactivity-sweep.job.ts:35` удалить (закрыт Д-12) |
| комментарии кода (§ 2) | `student.types.ts:5`–`:9`, `student.ar.ts` (`idleSince`, обход, `inactiveDays`), `student.state.ts:45`–`:52`, `inactivity-sweep.job.ts:5`–`:12`, `list-stream-mentors.uc.ts:9` и его тест `:7`, `inactivity-data.ts:3`–`:7`, `my-study.story.ts:18`–`:24` |
| `docs/state/` | `bun run docs:gen` |
| `docs/product/about/product.md:49` | не затронут в Ф4: «снятие с учёбы» уходит с Ф5 (операция) — правка там |

## 10. Данные и доступ

**Данные** (data-keeper). Триггеры: новое поле записи студента; смысл отметок; уходит экран, на котором лежат снимки бесед, и уведомления с кнопками в лентах. Живые данные не читались; формат — по коду: `StudentState` — `v.object` (лишние поля отбрасываются), репозиторий разбирает файл целиком `v.array(StudentArDef.state)` и первой записью переписывает весь файл (`backend/stream/src/infra/student.json-repo.ts:10`, `:13`–`:18`, `:92`).

**Спайк** (вопрос: прочитает ли прежний код запись с `mentorKeep`; прогон — `/tmp/claude-1000/s/232645625252/scratchpad/spike/spike-old-schema.ts`, код выброшен). `v.safeParse(StudentArDef.state, …)` схемы на `5b933b874` с полем `kept: {at, until}` и прежними `notices` — `success: true`, поле отброшено, `notices` целы. Вывод: откат читает новую запись, теряя решения «Оставить».

| Поле | Было | Станет | Новый код читает старое | Старый код читает новое (откат) | Действие |
|---|---|---|---|---|---|
| `mentorKeep` | нет | `{at, until?}` | да: нет — не оставлен | да: отбрасывается (спайк); при первой записи прежним кодом — теряется, дело ментору откроется снова на ближайшем обходе прежнего кода («кандидат») | Д-15: тест «новая запись → прежняя форма» — `safeParse` записи с `mentorKeep` схемой без поля |
| `notices` у учащихся | «последняя отправка», повтор | «сообщено в этот простой» | да: прежние отметки — «уже сообщено»: сверка при старте заводит дела тихо (К-12; план § 5, «Идущее»), второго «Нового дела» нет | да: форма та же; прежний код возобновит повтор каждые 2 дня | П-4 (тихо на выпуске) |
| `notices` у зачисленных в незапущенный поток | прежний обход ставил | не основание для дела; `activate` снимает тихо | да: простой не идёт (Д-3) | да | Д-3, Д-10, П-4 |
| `activeSince` у записей, запущенных после выпуска | запуск не ставил | `activate` ставит | — | да: поле есть в прежней схеме | — |
| снимки бесед с верхом пути `removeCandidate` (`data/conversations/`) | экран есть | экрана нет | «Прежний экран не восстановлен — начнём сначала.» и главное меню (отказ `restore`, § 7 Е-8) | — | Е-8 |
| ссылки на `removeCandidate` (`data/links/`, кнопка «🛑 Кандидат на снятие» лежащих уведомлений) | экран есть | нет | ответ канала без сбоя — **не сверено**, какой (Е-8 закрепляет) | — | Е-8 |
| кнопки лежащих «Учёба стоит» | ссылка на карточку потока | уведомления нет, экран есть | открывает карточку потока | — | — |
| задачи (`data/task/tasks.json`) | — | + два вида (строки) | да | да: «реши по сообщению» (Ф1) | рост — C-DEBT-91, строка проверки выпуска (план § 5) |

- **Путь.** Скрипта миграции нет, перезаписи живых записей нет: поле необязательное, отметки читаются как есть. Вопроса человеку о миграции нет.
- **Сколько и чьих.** `data/streams/` (записи студентов — меняются только кодом по ходу жизни), `data/task/`, `data/conversations/`, `data/links/` — вне git (`docs/guides/ops/data.md`, «Каталоги»). Сколько учащихся с отметками на выпуске (= сколько дел заведёт первая сверка) — **не сверено**, живые данные; строка — в проверку выпуска рядом с размером `task/tasks.json` (план § 5, задача «Строки к выпуску»).
- **Обратимость.** Системный бэкап — шаг `deploy.sh` (`docs/guides/testing/release-check.md`, «Порядок», п. 2). Откат до Т3 — обычный (новых значений списков нет; ломающее значение `platform` — Ф5).
- **Идущее.** Кто на выпуске молчит ≥ 5/≥ 7 дней с прежними отметками — дела заведёт сверка тихо; без отметки (прежний обход пропустил) — первый обход громко. Решения «Оставить» до выпуска нет — повторов «Кандидат на снятие» после выпуска нет.

**Доступ** (security-auditor). Триггеры: новый вызывающий `keepStudent`; ввод человека — срок; новое чтение `getStudentIdle` (`refs` задачи, параметры экрана).

| Что открыто | Сценарий | Чем грозит | Чем закрыто |
|---|---|---|---|
| `keepStudent` | админ или чужой ментор «оставляет» студента по `studentId` | глушит дело чужого ментора | `canKeep` — только ментор потока записи (поток — из записи, вход `streamId` сверяется с ней: чужая — `NOT_FOUND`); админ с ролью — отказ (Д-11) |
| срок `remindIn` | `99999d`, `-5d`, мусор, длинная строка | вечное «оставлен» | `KeepTermVo` в схеме UC (≤ 3 цифр, 1–56 дней) — отказ до записи; экран — та же проверка до вызова |
| `getStudentIdle` | кто угодно читает отметки и решения ментора по `studentId` | чужие решения и даты | `canSeeIdle` — сам студент или ментор потока; прочие — `ACCESS_DENIED` (вклад — «дела нет»); дни простоя открыты и прежде (состав потока) — данные открыты по умолчанию (`docs/product/about/values.md`) |
| экран `keepStudent {streamId, studentId}` | подставить чужую запись в адрес | — | экран читает `getStudentIdle` — отказ → состояние `left`; действие — `canKeep` |
| «Новое дело» обоих видов | чужое дело в сообщении | — | получатель — исполнитель задачи; вклад читается от его имени (бриф Ф2 § 10) |

След: «Оставить» — в логе операций (`data/oplog/`), отметки обхода — запись Job в том же логе.

## 11. Не покрыто платформой

- **Переход варианта — только на `start` сторис модуля вклада** (UI-03): «К учёбе» на шаг — обход новой сторис `resumeStudy` по прецеденту проекта (план, расхождение 4); цена — перенос двух экранов в `shared/`. Заявки нет.
- **Вариант-ввод «кнопки и своё значение» вклада** не выражается полем (`node_modules/dmg-ui/packages/chat-ui/src/wizard/wizard-answer.ts:29`) — обход сторис «Оставить» по образцу пояса (план, расхождение 3). Заявки нет.
- **Превью вклада** — карточки «не занимается» и «Учёба стоит» в снимках не видны (Ф1 § 11): обход — З-*, Е-1, Е-3.

## 12. Комнаты

**Предложение — две комнаты Opus по очереди, граница — контракт § 5.1–5.5.**

- **Комната А — домен и прикладной слой и уход старого:** § 5.1–5.5 (запись, правило, события, ошибки, `StudyTerm`, UC, виды, ER, обход, сверка), Д-1…Д-15, П-1…П-4; уход всего, что держится на снимаемых контрактах домена, — `getStudentInactivity`, экран и сторис кандидата, уведомления `candidateNotice`, `studyStalled` (их код, представления, тесты, регистрации, 11 снимков, оба прежних теста `streams-inactivity.e2e.test.ts`) — § 3 «Уходит»; комментарии кода домена, `stream.md`, `task.md`, T-DEBT-27. Гейт — `bun run check`, `bun run arch:check`. Сдача — § 14, «Часть А».
- **Комната Б — новый UI и e2e:** § 5.6–5.10, З-*, Э-*, Н-*, Е-* (файл `streams-inactivity.e2e.test.ts` пишется заново), перенос экранов, новые снимки, остальные документы § 9, D-OS-19, D-DEBT-52. Начинает с «Части А» сдачи, spec не читает.
- **Почему две:** фаза больше Ф2 — домен (новое поле, правило с четырьмя входами, два UC, три ER, два Job) и UI (два вклада, сторис с экраном, уведомление, новая сторис с переносом, уход пяти Def) — одна комната упрётся в контекст. Домен проверяется без UI своими тестами; контракт для UI зафиксирован здесь.
- **Шов:** уходящий UI читает `getStudentInactivity` (`remove-candidate.scode.ts:67`) и payload `wasWarned` (`candidate-notice.notification.ts:41`, `:53`) — правка домена ломает его, поэтому уход — в комнате А, а не в Б. Между комнатами ветка без «Учёба стоит» и «Кандидат на снятие» — только в ветке, выпуска между ними нет.
- **Одна комната** — если менеджер ценит сквозной Е-1 выше контекста (так решён Ф2); тогда ритм: домен по одному, затем UI пачкой.
- Ревью — отдельной комнатой после Б (reviewer, security-auditor — `keepStudent`, `getStudentIdle`; voice — тексты § 5.6–5.9).

## 13. Риски, решения, вопросы, вердикты

### Риски

- **Порядок реакций** (`node_modules/dmg-core/docs/guides/event-reaction.md`, «Порядок реакций»). Закрытие дела после «Оставить» и после занятия — реакция на событие: экран, восстановленный выходом `back`, может застать задачу ещё открытой. Вклад решает по записи (`idle`/`stalled` из `getStudentIdle`), запись уже изменена командой — карточки нет, задача закроется следом. То же у «Нового дела»: если студент начал занятие до доставки — «📋 Новое дело.» без строки (вклад — «дела нет»), окно — доли секунды.
- **Отказ громкой реакции** «открыть» — лог; пропуск чинит сверка тихо, «Нового дела» тогда нет (как у всех видов, D-OS-19).
- **«Новое дело» в полночь школы.** Обход — 19:00 UTC (00:00 школы, `inactivity-sweep.job.ts:6`): «Новое дело» о простое приходит ночью — как прежние «Учёба стоит» и «Кандидат на снятие». Не меняем; кандидат — время обхода, Т4.
- **Раскладка кнопок экрана «Оставить»** — четыре действия: расстановка по рядам — `OptionLayout` канала, **не сверено**; spec SC-2 рисует «Через неделю», «Через две недели» одним рядом. Е-3 закрепляет фактическое; разойдётся — ux решает (столбец допустим).
- **Перенос экранов** в `shared/` трогает импорты `learning` и, возможно, имена файлов фронта (NM-01) — механический риск, гейт его ловит.
- **Откат после выпуска** теряет «Оставить» и возобновляет повтор (§ 10) — для аварии приемлемо.

### Решено без человека

| Вопрос | Выбранное | Как переиграть |
|---|---|---|
| повторное открытие после «Оставить» (architect, tech-lead) | отметка ментора остаётся, «ждёт» — отметка новее `mentorKeep.at`; план § 3 говорил «`keepStudent` снимает отметку» — иначе дело студента лгало бы «на 7-й день узнает ментор» | дёшево: правило § 5.2 |
| отметки «сообщено» (data-keeper) | прежние `notices` — без новых полей; `F.service` снят | дёшево |
| запуск и начало простоя (tech-lead) | `activate` ставит `activeSince`; обход — запись `active` в идущем потоке | дёшево |
| имя события ментору | `inactivityRemoveCandidate` → `inactivityReported`, без `wasWarned` | дёшево: шина в процессе |
| чтение простоя (security-auditor, tech-lead) | `getStudentIdle` с политикой «сам или ментор» вместо `allowAll` `getStudentInactivity`; одно чтение на карточку | дёшево |
| срок «Оставить» — момент (ux, tech-lead) | начало дня школы через N дней: дело приходит в начале названного дня | дёшево |
| кнопки «Через неделю» / «две недели» (ui) | обычные действия с фиксированным входом, не действие строки | дёшево |
| отказ, когда дела уже нет, на экране «Оставить» (ux) | экран показывает состояние строкой и только «Назад» | дёшево |
| «Оставить» дважды (product) | второе — «ℹ️ Это дело уже решено.» (`ALREADY_KEPT`), студенту второго «оставил» нет | дёшево |
| строка «📅 …» и «дата записи не сдвигается» (voice, product) | в Ф5 вместе с записью: до неё текст обещал бы несуществующее | — |
| «📍 Следующий шаг» (ui) | заголовок урока текущего шага и номер урока: заголовков шагов в снимке потока нет (`platform/domain/src/stream/content-sync.types.ts:12`–`:21`) | дёшево: текст |
| исходы закрытия (architect) | таблица § 5.5: «решено» — решение исполнителя, остальное — «отменено» | дёшево |
| две комнаты (менеджер решает) | предложение § 12 | — |

### Вопросы

*Человеку* — нет: миграции и перезаписи живых данных нет (§ 10), утверждённое spec не меняется.

*Менеджеру и координатору:*

1. **План § 3** — правки по брифу: «`keepStudent` снимает отметку ментора» → «отметка остаётся, „ждёт“ — отметка новее решения» (§ 5.2); «Контракты между слоями», строка «простой — `getStudentInactivity` + «оставлен до»» → «`getStudentIdle`» (§ 5.4); «Устройство» += события `studyResumed`, `mentorKept`, переименование `inactivityReported`, UC `getStudentIdle`, ER `closeIdleTasks`.
2. **Комнаты** — две или одна (§ 12).
3. **ux** — раскладка рядов экрана «Оставить» после Е-3 (§ 13, «Риски»).

### Вердикты

- **tech-lead домена и прикладного слоя:** согласен — правило простоя одно (§ 5.2), сверка и повтор без гонки — отметкой; запуск закрыт `activeSince` и статусом; контракты UC и событий названы; T-DEBT-27 закрывается Д-12.
- **tech-lead UI:** согласен — «К учёбе» по прецеденту второй сторис с переносом двух экранов, «Оставить» — по образцу пояса; вклады — «дела нет» по записи, не по задаче; уход пяти Def перечислен.
- **test-designer (домен и UI):** согласен — случаи покрывают критерии плана Ф4 (§ 8, п. 2 со ссылками на случаи), уровни выбраны по пирамиде; ряды — `rowsOf` (Е-1, Е-3); удалённое — таблицей «что защищал → где покрыто»; политика — субъект с ролью ADMIN.
- **data-keeper:** согласен — поле необязательное, прежняя схема его отбрасывает (спайк), отметки читаются как есть, миграции нет; снимки на ушедшем экране — Е-8; строка выпуска о числе дел — в плане. Замечание: «не сверено» о ссылке лежащей кнопки закрыть фактическим ответом в Е-8.
- **security-auditor:** согласен — `keepStudent` — только ментор потока записи, срок ограничен схемой UC, чтение простоя — с политикой исполнителя; админ с ролью — в отказах.
- **architect:** согласен — новых связей модулей нет; события — своего агрегата (MAN-08); правило «ждёт» — одно на четыре входа; замечание — правка плана § 3 (вопрос 1).
- **product:** согласен — истории фазы в случаях; «📅» и «дата записи» отложены честно до Ф5; К-3 «в выбранный день» — начало дня.
- **ux:** замечание — раскладка рядов экрана «Оставить» не сверена (вопрос 3); в остальном путь SC-2, SC-5, SC-6 сохранён, «Назад» без решения есть.
- **voice:** согласен — тексты § 5.6–5.9 — из spec после голоса; новые — строки состояния экрана «Оставить» и «Решать уже не нужно» студенту — по образцу «ℹ️ Решать уже не нужно: …»; проверить на ревью «📍 Следующий шаг: «…» (урок N)».

**Ответы менеджера (2026-12-16):**
- Правка плана § 3 — внесена: правило «отметка новее решения» вместо «`keepStudent` снимает отметку», `mentorKeep`, `StudyTerm`, события `mentorKept`, `studyResumed`, `inactivityReported`, ER `closeIdleTasks`, чтение `getStudentIdle`.
- Комнаты — две Opus по очереди: А — домен, прикладной слой и уход старого UI (гейт фазы зелёный, коммит); Б — новый UI и e2e (гейт, коммит). Ревью — одно, на всю фазу, отдельной комнатой.
- Раскладка «Оставить» (ux) и ответ лежащей кнопки-ссылки «Кандидат на снятие» (data-keeper) — закрепляют Е-3 и Е-8 фактом, проверка на ревью.
- Число дел первой сверки на выпуске и потеря «Оставить» при откате — строки в проверку выпуска (tasks.md).

## 14. Сдача


### Комната А — домен, прикладной слой, уход старого

**Статус:** эскалация по гейту — всё по § 5.1–5.5 и уходу сделано, тесты зелёные; гейт фазы красный только UI-11 (`arch:check`, `gen:e2e`): `getStudentIdle` и `keepStudent` объявлены `visible`, а экранов, которые их читают и вызывают, нет до комнаты Б. Граница § 12 по гейту не режется; обхода (`visible: false` на время) не делал — решение за менеджером.

**Сделано (по § 5):**
- запись — `mentorKeep` (`MentorKeepVo`, необязательное поле), `notices` — отметки «сообщено в этот простой», `F.service` снят; вид записи их не отдаёт (`student.state.ts`, `student.ar.ts`);
- правило простоя одно — `StudentAr`: `stalledCase(facts)`, `idleCase(facts)`, `idleState(at, facts)` (ответ чтения), `needsInactivityNotice`/`noticeInactivity` по таблице § 5.2, `keep(until, facts, at)` с отказами по порядку; `InactivityFacts += streamRunning`; `NOTICE_EVERY_DAYS` ушёл; сброс — `resumeStudy` (шаг, начало, продолжение, возврат: `studyResumed` при непустой цепочке) и тихий `clearIdle` (`activate`, `approve`, `reinstate`); `activate` ставит `activeSince = at`;
- факты по потоку — новый `StudentIdleFacts.of(stream, student)` (`platform/domain/src/stream/student-idle-facts.ts`): одни на обход, сверку, `keepStudent`, `getStudentIdle`;
- срок — `StudyTerm.days(text, bounds)`, `KEEP_TERM`, `KeepTermVo` (`platform/domain/src/stream/study-term.ts`), открыты в `contract.ts` для экрана комнаты Б;
- события — `inactivityReported` (было `inactivityRemoveCandidate`, без `wasWarned`), `mentorKept {until?}`, `studyResumed`; ошибки — `AWAITS_OUTCOME`, `IDLE_RESUMED`, `ALREADY_KEPT`; Policy — `canKeep` (только ментор потока), `canSeeIdle` (сам студент или ментор потока);
- UC `keepStudent` (`until` — начало дня школы через N дней), `getStudentIdle` (выход § 5.4; `next` — новый `StudentProgressDqs.currentStep()`, схема `CurrentStepVo`); `getStudentInactivity` удалён (домен, `backend`, тест);
- виды `stream.studyStalled`, `stream.studentIdle`, `StreamTaskRefs`, конверт `StudentIdleTasks`; ER `openStudyStalledTask`, `openStudentIdleTask`, `closeIdleTasks` (таблица § 5.5); обход — только `active` в идущем потоке; сверка — три вида одним прогоном, потоки одним `findByIds`;
- уход старого UI: `ManageStreamStoryDef`, `RemoveCandidateScreenDef`, `CandidateNoticeNotificationDef`, `StudyStalledNotificationDef` — Def, код, представления, тесты, регистрации (модуль UI, `index.ts`, `streams-codes.ts`, `streams-chat.views.ts`, бот, превью), 11 снимков (diff `.snap` — только эти 11 удалений); из `inactivity-data.ts` — `RemoveCandidateFields`, `WasWarned` и ставший ничьим `InactiveDays`; кандидат в тест-ките `streams-world`; `runners/bot/tests/e2e/streams-inactivity.e2e.test.ts` удалён целиком (комната Б пишет заново);
- документы: `platform/domain/docs/stream.md` (§ 2, § 4, § 6 «Простой», § 8, § 11), `platform/domain/docs/task.md` (§ 1, список видов), T-DEBT-27 (пункт `inactivity-sweep.job.ts:35` удалён), D-DEBT-52 «Суть» (ушедшие места), комментарии кода домена (§ 9), `docs/state/` — `docs:gen`.

**Отступления (с причиной):**
- `idleCase(facts)` без `at`: правило § 5.2 сравнивает отметку с решением, часы не нужны; ответ чтения — отдельный `idleState(at, facts)`.
- `keep`: поток не идёт — `NOT_STUDYING` (бриф отказа не назвал; иначе вышло бы `ALREADY_KEPT`).
- `StudentIdleFacts` — новый класс домена вместо четырёх копий «поток идёт + ждёт итога» в прикладном слое (CODE-05).
- `studyResumed` добавлен в `emits` UC `completeStep`, `startSession`, `continueSession`, `returnSession` (MAN-06: событие публикуют они).
- `keepStudent`: недостижимая ветка «срок прошёл схему, но не разобран» отдаёт `INPUT_VALIDATION`, а не бросок (ERR-01).
- Минимальные правки UI-документов ради ссылок на удалённые файлы: `platform/ui/docs/mentoring.md:33` (ссылка на `remove-candidate.screen.ts`), `platform/ui/docs/streams.md:36`, `:60` (`manageStream`, экран кандидата). Остальное в них — комнате Б.

**Проверки:**
- Гейт фазы `agent-gate` — **красный**, код 2, 31.7 с: `arch:check` и `gen:e2e` — по 2 нарушения UI-11 (выше); `docs:check`, `docs:links`, `docs:gen:check`, `lint`, `tslint`, `test` — ok. Первый прогон давал ещё MAN-06 по `studyResumed` — исправлено (`emits`).
- `bun run docs:check` — код 0; `bun run docs:links` — код 0.
- Шаги: домен `stream` + `backend/stream` + `frontend/streams` — 2192 pass; превью бота и UI-тесты бота — 770 pass (снимки обновлены `--update-snapshots`, diff — 11 удалений).
- Д-1…Д-15, П-1…П-4 — красные до кода (по одному: срок, запись, Ar, Policy, DQS, ER, UC, Job), затем зелёные.
- T-DEBT-27 (критерий § 8 п. 9): мутация `findByIds(streamIds.slice(0, 1))` в `inactivity-sweep.job.ts:35` вручную — Д-12 и ещё два теста обхода красные; возвращено.
- Критерий § 8 п. 5 — пусто; п. 4 — 2 строки, обе в `platform/ui/docs/mentoring.md` (:17, :50 — документ комнаты Б).

**Мутации** (`work/works/2026-12-13-tasks-mentor/mutations.md`): `--base 2902675f4` по изменённым `student.ar.ts`, `student.policy.ts`, `student-progress.dqs.ts`, обходу и сверке — 70, убито 67, выжило 3 — все по делу (границы «Оставить» в `student.ar.ts`: `mentorAt > keep.at`, `until <= at`, `mentorAt <= keep.at`); закрыты двумя тестами «Д-7, границы» — повторный прогон 70/70. Новые файлы (`--all`): 46, убито 43, выжило 0, отсеяно 3; `student-idle-tasks.ts` — мутантов нет.

**Удалённые тесты:**

| Что | Что защищал | Где покрыто |
|---|---|---|
| `student.ar.test.ts` — «5 дней без шагов (от enrolledAt)» у зачисленного | предупреждение зачисленному | поведение меняется: Д-3 («зачисленный» — ничего) |
| `student.ar.test.ts` — «7 дней впервые: wasWarned = false», «wasWarned = true…» | признак в событии | поле ушло; «сообщено ли студенту» — отметка (`studentNoticedAt`, Д-14) |
| `student.ar.test.ts` — «повтор через 2 дня», «цепочки независимы… оба повтора на 9-й» | период повтора | поведение ушло; «один раз» — Д-2 |
| `student.ar.test.ts` — «abandoned», «ждёт итога» (2), «нечего слать — без изменений» | нет отметок вне простоя | Д-3 (`test.each`: ушёл, ждёт итога; снимок без изменений) |
| `inactivity-sweep.job.test.ts` — «5 дней без шагов (от enrolledAt)», «повтор через 2 дня» | зачисленный; расписание повтора | Д-12 (зачисленный, поток в наборе — ничего; 7-й и 9-й день) |
| `get-student-inactivity.uc.test.ts` (4) | дни на момент запроса; чужая запись `NOT_FOUND`; выбывший | Д-14 (дни, `NOT_FOUND`); «выбывший — inProgress» — поле ушло вместе с потребителем |
| `candidate-notice.ncode.test.ts` (3) | имя и поток от получателя; ссылка на экран кандидата | уведомление ушло; «Новое дело» и карточка — З-1…З-7 (комната Б) |
| `remove-candidate.scode.test.ts` (11) | данные, права, снятие с подтверждением, `NOT_STUDYING`, `ACCESS_DENIED`, «К потоку» | экран ушёл; снятие ментором — экран итога (`student-outcome.scode.test.ts`, `mentoring.e2e.test.ts:161`, до Ф5); права «Оставить» — Д-11, Д-13 |
| `study-stalled.ncode.test.ts` (2) | дни и поток; ссылка на карточку потока | уведомление ушло; дело — З-8…З-11 (комната Б) |
| `streams-inactivity.e2e.test.ts` (2) | «Учёба стоит» → карточка; снятие с экрана кандидата | Е-1, Е-2 (комната Б); снятие — `mentoring.e2e.test.ts:161`–`:186`, адресаты — `abandonment-recipients.dqs.test.ts` |

Тест-кит `streams-world`: `withCandidate`, `withAbandonRefusal`, ответы `getStudentInactivity`/`markAbandoned` — служили только удалённым тестам. Аудит тестов (`scripts/test-audit/`) — за менеджером (лист команд).

**Места правки по признаку:** оба поиска § 2 повторены. Оставлены: `runners/bot/tests/fixtures/data-capsule/db/oplog/2026-11-25.jsonl:33` (история лога, § 2); `scripts/ui-app-test-scanner.test.ts:53` (путь `candidate-notice.ncode.test.ts` — строка-фикстура сканера в памяти, не файл); `stream.md` § 2 :25 и § 6 «снят с учёбы», `product.md:49` — Ф5; `my-study.story.ts:18`–`:24` и UI-документы § 9 — комнате Б.

**Оставлено комнате Б (точно):**
1. § 5.6–5.10 целиком: вклады `studentIdleTask` (`streams`), `studyStalledTask` (`learning`); сторис и экран `keepStudent` с кодом и представлением; уведомление `studentKept`; сторис `resumeStudy`; перенос `studyStep`, `stepDone` в `learning/shared/`; `platform/ui/src/streams/shared/idle-data.ts` (совет ментору, общий confirm «Покинуть учёбу» из `stream-card.screen.ts:174`–`:178`); регистрации UI и бота; новые примеры превью.
2. З-*, Э-*, Н-*, Е-1…Е-8 — файл `runners/bot/tests/e2e/streams-inactivity.e2e.test.ts` пишется заново (сейчас удалён).
3. UI-11 закрывается их чтением: `getStudentIdle` — вклады, экран, уведомление; `keepStudent` — экран.
4. Документы § 9: `platform/ui/docs/streams.md` (`keepStudent`, вклад, § 6 `studentKept`), `learning.md`, `tasks.md`, `mentoring.md` (:17, :50 — критерий § 8 п. 4), `docs/roadmap/tasks-system.md`, `docs/product/about/voice.md:35`, D-OS-19; комментарий `my-study.story.ts:18`–`:24`.
5. Критерии § 8 п. 3, 4, 6, 10.

**Контракт для комнаты Б (факт кода):** `GetStudentIdleUcDef` — выход как § 5.4 (`keep`, `next`, отметки — без ключа, если нет); `KeepStudentUcDef` — вход `{streamId, studentId, remindIn?}`, выход `{until?}`, отказы `STUDENT_NOT_FOUND`, `STREAM_NOT_FOUND`, `STUDENT_NOT_STUDYING` (и «поток не идёт»), `STUDENT_AWAITS_OUTCOME`, `STUDENT_IDLE_RESUMED`, `STUDENT_ALREADY_KEPT`, `INPUT_VALIDATION`; `KeepTermVo`, `StudyTerm`, `KEEP_TERM` — из `@o-scl/domain/stream/contract`; `StudentEvents.mentorKept` — payload `{studentId, userId, streamId, until?}`.

**Все ли крайние случаи:** да по § 7 домена; добавлены границы «Оставить» (обход ровно в `until`; решение в ту же минуту, что отметка) — по выжившим мутантам. **Лишних тестов** нет: декларации (`callers`, `visible`, `emits`) не тестировались (TST-09).

**Кандидаты:** нет новых.

**Хвосты:** UI-11 не учтён в § 12 брифа (граница комнат по гейту); форма `cause` конверта Job (`{kind: 'job', job, runId}`) и `INPUT_VALIDATION` — искал в `node_modules/dmg-core/src`.

### Комната Б — новый UI и e2e

**Статус:** готово. Гейт фазы `agent-gate` — зелёный (код 0; `test` — 36.4 с, весь прогон ~37 с): `docs:check`, `docs:links`, `docs:gen:check`, `lint`, `tslint`, `arch:check` (UI-11 закрыт — `getStudentIdle` читают вклады, экран срока и уведомление, `keepStudent` вызывает экран срока), `gen:e2e`, `test` — ok.

**Сделано (по § 5.6–5.10):**
- вклад ментора `studentIdleTask` — `platform/ui/src/streams/keep-student/student-idle-task.plug.ts`, код `frontend/streams/logic/src/keep-student/student-idle-task.pcode.ts`: одно чтение `getStudentIdle`, поток, имя; «дела нет» — `idle: false`, `ACCESS_DENIED`, `UNAUTHORIZED`, `StudentErrors.NOT_FOUND`; прочее — бросок; даты строк — только на экране (зона из контекста); `take {who, since: mentorNoticedAt}`; «🤝 Оставить» — переход на экран срока;
- сторис `keepStudent` и экран срока `keepTerm` (`keep-student.story.ts`, `keep-term.screen.ts`, `.scode.ts`, `.types.ts`, `.view.ts`): четыре решения, свой срок — проверка `KeepTermVo`, выходы `keptUntil` (день `until` по зоне человека), `keptQuiet`, `after` — `back`; состояния `resumed`, `left`, `awaitsOutcome`, `kept` — строкой без кнопок решения; отказы из `catches` — экран перечитывается;
- уведомление `studentKept` (`student-kept.notification.ts`, `.ncode.ts`, `.view.ts`): поток и текущий шаг от имени студента, ссылка «▶️ К учёбе» — шаг занятия, без шага или при отказе — «Моя учёба»;
- вклад студента `studyStalledTask` (`platform/ui/src/learning/resume-study/study-stalled-task.plug.ts`, `frontend/learning/logic/src/resume-study/study-stalled-task.pcode.ts`) и сторис `resumeStudy` (`start` — `studyStep`, экраны `studyStep`, `stepDone`, `leads: [myStudy]`); перенос `studyStep`, `stepDone` в `learning/shared/` — описание, код, представления и их тесты (NM-01 требует пары по пути описания; тесты перенесены без правок);
- `platform/ui/src/streams/shared/idle-data.ts`: совет ментору, подтверждение «Покинуть учёбу?» (карточка потока берёт его оттуда), состояния и тексты экрана срока;
- регистрации: модули UI, `index.ts`, реестры кода и представлений, бот (сторис `keepStudent`, `resumeStudy`, уведомление `studentKept`), превью — 8 примеров (`keepTerm`: `open`, `resumed`, `left`, `awaitsOutcome`, `kept`; `studentKept`: `withStep`, `toHub`, `long`), diff `.snap` — только они;
- `runners/bot/tests/e2e/streams-inactivity.e2e.test.ts` заново: Е-1…Е-8 (Е-8 — два теста);
- документы § 9: `platform/ui/docs/streams.md`, `learning.md`, `tasks.md`, `mentoring.md`, `docs/roadmap/tasks-system.md` (сценарий и вопрос 6), `docs/product/about/voice.md:35`, D-OS-19 (п. 3 и подпись), комментарий `my-study.story.ts`; `docs/state/` — `docs:gen`.

**Проверки (критерии § 8):**
- п. 3: `bun test runners/bot/tests/e2e/streams-inactivity.e2e.test.ts` — 9 pass; вместе с `tasks`, `mentoring`, `learning-step`, `study-hub` — 35 pass, 0 fail;
- п. 4: `git grep -n -i "кандидат на снятие" -- platform frontend` — пусто;
- п. 5 (повторно, `--untracked`) — пусто; п. 6: `grep -rl "PlugDef.define" platform` — 6; п. 10: `grep -rn "GetStudentProgressUcDef" platform/ui/src/streams/keep-student platform/ui/src/learning/resume-study` — пусто;
- п. 7: `bun run arch:check` — 0; п. 8: `bun run docs:check`, `bun run docs:links`, `docs:gen:check` — зелёные;
- код UI: З-1…З-11 (`student-idle-task.pcode.test.ts` — 14, `study-stalled-task.pcode.test.ts` — 15), Э-1…Э-5 (`keep-term.scode.test.ts` — 25), Н-1 (`student-kept.ncode.test.ts` — 4) — красные до кода (заглушки генератора, затем `CodeDefect`), затем зелёные; превью бота и UI-тесты бота — 778 pass.
- Граф после: 767 узлов, 1359 рёбер; «до» не замерено (git — только чтение, второй копии на базе не делал).

**Отступления (с причиной):**
1. Экран срока — `keepTerm` (файлы `keep-term.*`), не `keepStudent`: имя экрана и сторис одного модуля совпадали — `UiIds: повтор id openSchoolUi/streams/keepStudent`. Сторис — `keepStudent`.
2. Состояние экрана срока — из выхода `getStudentIdle`, статуса записи в нём нет: `idle` — `open`; отметки ментора нет — `resumed`; дело студента ждёт (простой идёт) — `kept`; простой не идёт: программа пройдена (`next` нет, `completed = total > 0`) — `awaitsOutcome`, иначе `left`. Отказ чтения `ACCESS_DENIED`, `UNAUTHORIZED`, `NOT_FOUND` — `left` с именем «Студент»; прочий — экран отказывает. Граница: ушедший или выпускник с пройденной программой показал бы «ждёт итога» — его дело к этому моменту закрыто событием (`abandoned`, `completed`), экран достижим только старым путём.
3. Пример `long` у экрана срока не добавлен: имени в тексте экрана нет, снимок совпал бы с `open`; имя — в заметке выхода, её снимок не показывает.
4. `notice` студента — «учёба в потоке «…» стоит {days} дн» без точки: «Новое дело» ставит свою точку, иначе «дн..». Строка «Нового дела» — как в брифе.
5. «✍️ Свой срок» кнопкой не показан (образец — экран пояса): подсказка зовёт писать сразу, сообщение — основное действие. Ряды — по SC-2: `[Через неделю][Через две недели]`, `[🔕 Не напоминать]`, `[Назад]` (Е-3).
6. Поле срока получило смысл (`F.meaning`: «Через сколько напомнить», подсказка, пример `10d`): без него шаг повторного ввода писал «Введи: <описание для программиста>».
7. Е-5 (факт, `dmg-ui` 0.44.0): неверный срок — шаг поля с замечанием и «❌ Отмена», кнопки экрана сняты, ввод ждёт снова; к карточке — «❌ Отмена» → «Отменить» → вопрос срока → «Назад».
8. Е-1 (факт): без дел кнопки «📋 Мои задачи» в главном меню нет — «Ничего не ждёт» проверено командой `/tasks`, отсутствие кнопки — в меню.
9. Е-2 (факт): следом за итогом «Покинуть» студенту приходит приглашение к отзыву о потоке — итог ищется по тексту, не последним сообщением.
10. Е-8 (факт): снимок на `removeCandidate` — «Прежний экран не восстановлен — начнём сначала.» и меню, запись учится; кнопка-ссылка лежащего «🛑 Кандидат на снятие» (ссылка `open` на `removeCandidate`) — ответ на нажатие без текста, «Прежний экран не восстановлен — начнём сначала.» и главное меню, ошибок в логе нет.
11. `frontend/app/src/task-case-host.test-kit.ts` — свой реестр чужих модулей вместо `ForeignCodes` пакета: его `AbsentPlugCode` не задаёт `go` переходам, юнит вклада отказывает (`CodeDefect` «не задал go варианту-переходу»), как только у чужого модуля есть вклад с переходом (`studyStalledTask.study`) — падали все тесты вкладов потоков (заявка в группу, участник без основания, заявка в поток).
12. `runners/bot/tests/e2e/tasks.e2e.test.ts:859` — «ℹ️ Это дело уже решено.» → смысл «уже решено»: тот же текст теперь в снимке `keepTerm kept`, D-OS-22 краснел.
13. `frontend/learning/logic/package.json` (+ `bun.lock`) — зависимость `valibot` (ARC-14): вклад разбирает `refs` схемой вида; новой библиотеки нет, версия — как у соседей; `bun install --frozen-lockfile` — без изменений.
14. Правки своих red-тестов: Э-4 — поле замечания `text`, не `message` (форма пакета); З-8 — `notice` без точки (п. 4); З-6 — адрес `keepTerm` (п. 1).

**Мутации** (`work/works/2026-12-13-tasks-mentor/mutations.md`, `--all` по новым файлам, база — 6696673ad): код (`student-idle-task.pcode.ts`, `keep-term.scode.ts`, `student-kept.ncode.ts`, `study-stalled-task.pcode.ts`) — 63, убито 61, выжило 2: `keep-term.scode.ts:93` `total > 0` → `>= 0` — по делу, закрыт случаем Э-3 «пустая программа — `left`» (повтор — 62/63); `study-stalled-task.pcode.ts:53` — текст броска недостижимой ветки сужения типа (вариант скрыт доступностью) — шум. Представления (`--tests` превью бота) — 14, убито 14.

**Удалённые тесты:** нет (тесты `studyStep`, `stepDone` перенесены в `shared/` без правок).

**Места правки по признаку:** поиск § 2 по документам повторён (`git grep --untracked`). Оставлены: `docs/roadmap/tasks-system.md:18`, `:25` (бизнес-проблема — откуда пришли, не нынешнее поведение), `docs/product/about/voice.md` (образцы голоса), `platform/domain/docs/stream.md:25`, `:70`, `docs/product/about/product.md:49` — Ф5; строки «перестал учиться» не добавлялись.

**Все ли крайние случаи:** да по § 7; добавлен Э-3 «программа пустая — `left`» (по мутанту). **Лишних тестов** нет: декларации и тексты Def не тестировались (TST-09), тексты — снимки.

**Кандидаты:**
- заявка `dmg-ui`: `ForeignCodes` (`AbsentPlugCode`) — шаг `go` у вариантов-переходов чужого вклада; после неё `TaskCaseHost` вернуть на `ForeignCodes`;
- сервис задач: «Новое дело» дописывает точку к `notice`, который уже кончается точкой (сокращение «дн.»); после правки — вернуть точку в `notice` студента;
- `getStudentIdle` без статуса записи — если ревью сочтёт границу п. 2 важной, поле статуса в выходе (правка контракта UC, домен).

**Хвосты:** бриф назвал экран и сторис одним именем (`keepStudent`) — конфликт id ловит только сборка набора; Е-1 предполагал кнопку «📋 Мои задачи» в меню без дел.

### Правки после ревью (комната Б, по `reviews/f4-review.md`)

- **R1** — `platform/domain/src/stream/student/student.ar.test.ts`, `StudentAr.view`: учащийся с цепочкой простоя (`notices`, `mentorKeep`) и без неё — `inProgress: true`, `enrolled: false`, `'notices' in view` и `'mentorKeep' in view` — `false`. Мутанты `inProgress: !this.hasIdleChain()` (`student.ar.ts:1291`) и `enrolled: !this.hasIdleChain()` (`:1292`) — временной правкой: оба красные (второму понадобилась запись без цепочки — с цепочкой он совпадал с ожиданием); файл возвращён, `git diff` пуст.
- **V1, R2** — заметка выхода `keptUntil`: шаблон «Не начнёт заниматься — напомню {date}» без своей точки, точку конца фразы несёт `date` — краткий месяц обычно кончается точкой («27 дек.»), но не всякий («27 мая» — точка добавляется одна, `KeepTermScreenCode.sentenceEnd`). Тест Э-1 «27 мая.» (красный без правки — проверено); Е-3 и Е-5 ждут дату без своей точки и `not.toContain('..')`. Тот же узор в новых файлах фазы искал (`}.`, `дн.`, `formatShortDate`): строки карточки ментора с датой точку не дописывают, `notice` студента — исправлен ранее; других нет.
- **V2** — поле своего срока: подпись «Срок напоминания», пример `10d`, подсказки нет; формат звучит один раз — в отказе проверки (Е-5 проверяет: формат в сообщении шага один раз).
- **V3** — описание варианта `drop` вклада студента: «Студент сам покидает учёбу в этом потоке (`dropStudent`)…».
- **R3, U1** — долг кода: **C-DEBT-116** (копия реестра чужих модулей в `TaskCaseHost` вместо `ForeignCodes` `dmg-ui`), **C-DEBT-117** (после неверного срока шаг поля `dmg-ui` 0.44.0 оставляет только «❌ Отмена»; Е-5 ссылается на запись). Заявки `dmg-ui` — у координатора.
- **Снимки:** не менялись — заметки выходов и шаг поля превью не рисует; diff `.snap` пуст.
- **Проверки:** гейт фазы `agent-gate` — зелёный, код 0, `test` 42.6 с; `bun run docs:check`, `bun run docs:links` — зелёные (в гейте); `arch:check` — 0 (записи долга сверены ARC-12); `bun test runners/bot/tests/e2e/streams-inactivity.e2e.test.ts runners/bot/src/ui` — 787 pass; `docs:gen` — 2 файла состояния (описания экрана и вклада).
