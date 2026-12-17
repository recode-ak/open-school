# Бриф Ф6. Итог и отзывы

> Стадия — проектирование, бриф фазы (`node_modules/dmg-core/docs/product/processes/stages/design.md`, «Бриф фазы»). Вход — [plan.md](../plan.md) (Ф6; § 1 расхождения 5, 7, 9, 13; § 3 «Отзывы → задачи», UI; § 5; § 6; долг DISC-OS-10), [spec.md](../spec.md) (SC-3, SC-4, SC-8, SC-10, SC-12, К-7, К-8, К-9, К-12, К-16, § 4 «Лента событий», «Модель», § 5, § 6), [tasks.md](../tasks.md) (Ф6 — пять задач), [journal.md](../journal.md) («Кандидаты», «Хвосты»). Решения: D-OS-19 (`docs/decisions.md:401`), D-OS-23, D-UI-96, D-UI-53 (`node_modules/dmg-ui/docs/decisions.md:754`, `:1357`); долг: C-DEBT-91, C-DEBT-112, T-DEBT-27, DISC-OS-10, DISC-OS-8, DISC-OS-55 (`bunx dmg-core docs show <ID>`). Образцы и уроки — брифы и ревью Ф1–Ф5 ([4-idle.md](./4-idle.md), [5-term-abandon.md](./5-term-abandon.md)). Формат — штурм одной комнатой, шляпы по очереди: tech-lead домена и прикладного слоя, tech-lead UI (шаги 1–3), test-designer обоих слоёв (шаг 4), architect (новая связь модулей), data-keeper, security-auditor (шаг 5), product, ux, voice (заключительный круг). Сверено на `b2320b04d` (ветка `tasks-mentor`), `dmg-core` `0.24.1`, `dmg-ui` `0.44.0` (`package.json`). Живые данные не читались. Спайка нет: неизвестные сняты чтением кода (§ 10, § 13).

## 1. Цель и режим

**Цель.** Ментор видит в «📋 Мои задачи» дело «🏁 … ждёт итога» с переходом на экран итога; после итога — назад в «Мои задачи» с заметкой, и приходит «📋 Новое дело: отзыв о подопечном…». Дело «✍️ Отзыв о подопечном» ведёт прямо на ввод отзыва этому человеку, после записи — назад в «Мои задачи», дела нет. Студент после итога или ухода получает дело «✍️ Отзывы после потока» с «написано k из N» и сроком окна; переход — в окно отзывов. Дела-отзывы уходят: ментора — когда отзыв записан, студента — когда написано всем адресатам; оба — когда окно закрылось (исход «истекло») или закрыто возвратом (исход «отменено»). Итог студенту («🎓 Итог по модулю», «🎉 Курс пройден») говорит, что ментор может написать отзыв, без обещания. Уходят уведомления «🏁 Студент прошёл программу», «Окно отзывов о подопечном», «Окно отзывов открыто». Окна отзывов записанному платформой больше не говорят «покинул обучение».

**Режим** — новое поведение. Сохраняется (К-13): три итога и смена итога, «итоги подряд» (карточка следующего студента), «⬅️ К студенту»; хаб отзывов, окно и ввод отзыва, перезапись текста; «Новый отзыв» адресату; сообщение «Итог по модулю» (плюс строка); дела Ф1–Ф5.

**Истории:** Алексей US-4, US-5; Ержан US-2 (срок окна), US-6; Тимур, Марина — «по итогу знать, что скажет ментор»; Тимур US-6, Марина US-5 (слова окон отзывов). **К-7**, **К-8**, **К-16**; часть **К-9** (три вида громко), **К-12** (ждущие итога и живые окна — тихо).

## 2. Границы

**Узлы** (страницы состояния, `docs/state/`):

- домен потоков — `docs/state/open-school/stream/index.md`: вид `stream.outcomeDue` (константы, конверт), реакции на `programFinished` и `completed`/`abandoned`, Job `syncStudentTasks`, UC `getStudentProgress` (выход), `StudentAr` (момент «программа пройдена»);
- домен отзывов — `docs/state/open-school/peer-review/index.md`: паспорт модуля (`dependsOn` += задачи), агрегат `review-campaign` (`payload` — как кончилась учёба), `StudentFateDqs`, реакции открыть/закрыть дела, новый Job сверки, UC `getMyCampaigns` (выход), репозиторий кампаний;
- UI `mentoring` — `docs/state/openSchoolUi/mentoring/index.md`: вклад `outcomeDueTask`, экран `studentOutcome` (выходы), сторис `setStudentOutcome` (исходы);
- UI `peer-review` — `docs/state/openSchoolUi/peer-review/index.md`: вклады `mentorReviewTask`, `subjectReviewsTask`; новые сторис `writeMenteeReview`, `writeFateReviews`; экраны `reviewInput`, `reviewCampaign` — в `shared/`; уходят `mentorInvited`, `subjectInvited`; тексты окон (`stream-fate-profile.ts`);
- UI `streams` — `docs/state/openSchoolUi/streams/index.md`: уведомление `studyOutcome` (строка об отзыве), уходит `programFinished`;
- UI `tasks` — не меняется (место и «Новое дело» готовы с Ф1–Ф2).

**Файлы.**

| Что | Где |
|---|---|
| вид итога (домен) | `platform/domain/src/stream/stream-tasks.const.ts`, `stream-tasks.types.ts`, новый `platform/domain/src/stream/outcome-due-task.ts`; новые ER `platform/domain/src/stream/student/er/open-outcome-due-task.er.ts`, `close-outcome-due-task.er.ts` и `backend/stream/src/student/er/*` (+ тесты); `platform/domain/src/stream/student/job/sync-student-tasks.job.ts` (описание), `backend/stream/src/student/job/sync-student-tasks.job.ts` (+ тест); `student.ar.ts` (`programDoneAt`), `student.events.ts` (описания `programFinished`, `completed`); `uc/get-student-progress.uc.ts` и `backend/stream/src/student/uc/get-student-progress.uc.ts` (+ тест); регистрации `stream.module.ts` обоих слоёв, `contract.ts`, `index.ts` |
| отзывы → задачи (домен) | `platform/domain/src/peer-review/peer-review.module.ts`, `contract.ts`, `index.ts`; новые `peer-review-tasks.const.ts`, `peer-review-tasks.types.ts`, `review-campaign/review-campaign-tasks.ts`; `review-campaign/review-campaign.state.ts`, `review-campaign.ar.ts`, `student-fate.dqs.ts`, `shared/campaign-fields.ts`, `uc/get-my-campaigns.uc.ts`; новые ER `review-campaign/er/open-review-tasks.er.ts`, `close-review-tasks.er.ts`, Job `review-campaign/job/sync-review-tasks.job.ts`; `backend/peer-review/src/peer-review.module.ts` (+ тест), `review-campaign/er/*`, `review-campaign/job/*`, `review-campaign.repo.ts`, `review-campaign.repo.fake.ts`, `infra/review-campaign.json-repo.ts` (+ тест), `review-campaign/er/create-student-campaign.er.ts`, `uc/get-my-campaigns.uc.ts` (+ тесты), `review-campaign.fixture.ts` |
| вклад итога | новые `platform/ui/src/mentoring/set-student-outcome/outcome-due-task.plug.ts`, `frontend/mentoring/logic/src/set-student-outcome/outcome-due-task.pcode.ts` (+ тест); `mentoring.ui-module.ts` (`plugs`), `frontend/mentoring/logic/src/mentoring-codes.ts` |
| экран итога | `platform/ui/src/mentoring/set-student-outcome/student-outcome.screen.ts` (`exits`), `set-student-outcome.story.ts` (`outcomes`), `frontend/mentoring/logic/src/set-student-outcome/student-outcome.scode.ts` (+ тест) |
| отзывы — сторис и экраны | перенос `platform/ui/src/peer-review/write-reviews/review-campaign.screen.ts`, `review-input.screen.ts` → `platform/ui/src/peer-review/shared/`; их пары `frontend/peer-review/logic/src/write-reviews/review-campaign.scode.ts`, `review-input.scode.ts` (+ тесты), `campaign-window.ts`, `campaign-window.types.ts` → `frontend/peer-review/logic/src/shared/`; `frontend/peer-review/chat/src/write-reviews/review-campaign.view.ts`, `review-input.view.ts` → `frontend/peer-review/chat/src/shared/`; новые `platform/ui/src/peer-review/write-mentee-review/write-mentee-review.story.ts`, `mentor-review-task.plug.ts`, `platform/ui/src/peer-review/write-fate-reviews/write-fate-reviews.story.ts`, `subject-reviews-task.plug.ts`; коды `frontend/peer-review/logic/src/write-mentee-review/mentor-review-task.pcode.ts`, `frontend/peer-review/logic/src/write-fate-reviews/subject-reviews-task.pcode.ts` (+ тесты); `write-reviews.story.ts`, `peer-review.ui-module.ts`, `review-data.ts`, `review-examples.ts`, `frontend/peer-review/logic/src/peer-review-codes.ts`, `frontend/peer-review/chat/src/peer-review-chat.views.ts`, `frontend/peer-review/logic/src/peer-review-campaigns.test-kit.ts` |
| тексты окон | `frontend/peer-review/chat/src/shared/stream-fate-profile.ts`, `campaign-profiles.types.ts`, `review-hub.view.ts`, `review-campaign.view.ts` (после переноса), `review-hub.scode.ts` (данные) |
| строка об отзыве | `platform/ui/src/streams/choose-next/study-outcome.notification.ts`, `frontend/streams/logic/src/choose-next/study-outcome.ncode.ts` (+ тест), `frontend/streams/chat/src/choose-next/study-outcome.view.ts` |
| уходит | `platform/ui/src/streams/manage-stream/program-finished.notification.ts`, `frontend/streams/logic/src/manage-stream/program-finished.ncode.ts` (+ тест), `frontend/streams/chat/src/manage-stream/program-finished.view.ts`; `platform/ui/src/peer-review/write-reviews/mentor-invited.notification.ts`, `subject-invited.notification.ts`, их `*.ncode.ts` (+ тесты), `*.view.ts`; методы `subjectInvite`, `mentorInvite`, `inviteHeader` профиля и их типы (`campaign-profiles.types.ts:53`–`:55`) |
| регистрация UI | `platform/ui/src/index.ts`, `streams.ui-module.ts`, `frontend/streams/logic/src/streams-codes.ts`, `frontend/streams/chat/src/streams-chat.views.ts`, `runners/bot/src/ui/open-school-bot.ui-app.ts:27`, `:35`, `:60`, `:122`–`:123`, `:148`; `open-school-bot.preview.test.ts:27`, `:38`, `:94`, `:477`–`:482`, `:567`–`:569`, `:1130`–`:1160` (+ `.snap`) |
| e2e | новый `runners/bot/tests/e2e/outcome-reviews.e2e.test.ts`; переписываются `peer-review-notifications.e2e.test.ts`, `study-outcome.e2e.test.ts:83`–`:131`, ожидание `completeMarina` в `peer-review-write.e2e.test.ts:64`–`:84`; правятся `streams-lapse.e2e.test.ts:297`–`:309` (Л-2), `streams-inactivity.e2e.test.ts:241`–`:252` (Е-2 Ф4), `mentoring.e2e.test.ts:119`–`:145` |

**Вне фазы:** «обучение», «забросил(а)», род «(а)» и подписи исходов автора в модуле отзывов (`review-texts.ts:7`–`:12`, `askPrompt` `stream-fate-profile.ts:118`–`:177`, `review-guide.view.ts`, `review-input.view.ts:62`) — работа «Отзывы» (очередь, п. 4; журнал, «Кандидаты»); «Поздравляем!» в «Курс пройден» — тот же кандидат; лист голоса § 3, концепция `docs/roadmap/tasks-system.md`, слова «снят», «вы» — Ф7; DISC-OS-10 — пересмотр при закрытии работы (`tasks.md`); напоминания о висящих делах, «опоздал», отказ «не буду писать» — Т4.

**Поиск по признаку.** Описанное поведение: приглашения окна отзывов, «студент прошёл программу», выход после итога, читатели отзыва, «покинул обучение». На `b2320b04d`:

```bash
git grep -n -i -E "приглаш|прошёл программу|прошел программу|Окно отзывов о подопечном|Окно отзывов открыто|mentorInvited|subjectInvited|MentorInvited|SubjectInvited|ProgramFinished|programFinished" -- platform frontend backend runners docs ':!*.snap' ':!docs/state' ':!docs/roadmap/archive' ':!docs/research' ':!work'
git grep -n -i -E "участники потока|увидят адресат|покинул обучение|StudentCardScreenDef\]|outcomes: \{\}" -- platform/ui/src/peer-review platform/ui/src/mentoring frontend/peer-review frontend/mentoring
git grep -n -i -E "от задач не завис|От .questionnaire. и .task. модуль не зависит|дел-приглашений|приглашения делами|приглашения пока не дела" -- platform/domain/docs platform/ui/docs docs/roadmap
```

Найдено (кроме уходящих файлов целиком):

- **код:** `review-campaign.events.ts:11`, `:21` («UI приглашает»), `contract.ts:51`, `peer-review.module.ts:17`–`:22` (JSDoc без задач), `write-reviews.story.ts:8`–`:9` (C-DEBT-112), `campaign-profiles.types.ts:53`–`:55`, `stream-fate-profile.ts:54`, `:58`, `:86`, `:96` («покинул обучение»), `:179`–`:204` (приглашения — уходят), `review-input.screen.ts:82`, `:129`, `write-reviews.story.ts:29` («участники потока»), `student.events.ts:83` («Потребитель — уведомление ментору»), `complete-step.uc.ts:15`, `student-outcome.screen.ts:105`, `:117`, `:129` и `set-student-outcome.story.ts:5`–`:8`, `:24` (после итога — всегда карточка студента), `get-my-campaigns.uc.ts:70` backend (S02, C-DEBT-112);
- **документы:** `platform/domain/docs/peer-review.md:42`, `:67`, `:69`, `:73`; `platform/domain/docs/stream.md:39`–`:41`; `platform/domain/docs/task.md:49`; `platform/ui/docs/peer-review.md:19`, `:46`, `:50`, `:51`; `platform/ui/docs/mentoring.md:43`, `:50`; `platform/ui/docs/tasks.md:11`, `:39`; `platform/ui/docs/streams.md:54`;
- **оставлены:** снимки и фикстуры (`*.snap` правятся прогоном), `docs/roadmap/metrics/peer-review-system.md` (замысел отзывов — работа «Отзывы»), `docs/roadmap/discussion.md` (DISC-OS-10 — при закрытии), «программа пройдена» в описаниях экранов учёбы и строках статуса (`study-status-lines.ts:64`, `:99` — состояние, не уведомление).

## 3. Было → станет

| Где | Было | Станет |
|---|---|---|
| программа пройдена | ментору «🏁 Студент прошёл программу» со ссылкой на прогресс (`program-finished.notification.ts:32`) | дело `stream.outcomeDue` ментору (громко, «📋 Новое дело: … ждёт итога — программа пройдена»); ждущие без события — сверка тихо |
| после итога (экран итога) | всегда карточка студента: следующего или этого (`student-outcome.scode.ts:116`–`:118`), исходов у сторис нет (`set-student-outcome.story.ts:24`) | «итоги подряд» (`nextStudentId`) — карточка следующего, как было; иначе выход сторис `back` — туда, откуда пришёл («Мои задачи», карточка, прогресс), с заметкой «✅ Итог поставлен: …» |
| окно отзывов открыто | ментору «Окно отзывов о подопечном», субъекту «Окно отзывов открыто» (ссылка на окно) | дела `peer-review.mentorReview` и `peer-review.subjectReviews` (громко); приглашений нет |
| вход в отзыв из дела | — | ментор — прямо ввод отзыва подопечному (сторис `writeMenteeReview`, `start` — `reviewInput`); студент — окно (сторис `writeFateReviews`, `start` — `reviewCampaign`) |
| после записи отзыва | выход `sent`/`updated` → `back` (`write-reviews.story.ts:26`–`:36`) | так же во всех трёх сторис: из дела — назад в «Мои задачи» или в окно |
| окно закрылось | ничего | вклад — «дела нет» сразу; сверка закрывает задачу исходом `expired` |
| возврат студента | окно «ушёл» закрыто досрочно | и оба дела окна — `cancelled` |
| кампания | исход — 4 значения (`campaign-fields.ts:11`); «не прошёл» не различает «не освоен» и «не пройден», «забросил» — сам или платформа | + снимок `moduleOutcome?` (итог модуля) и `leftBy?` (`self` / `stopped`) в `payload` |
| `getMyCampaigns` | роль, исход, остаток, прогресс | + `moduleOutcome?`, `leftBy?` |
| `getStudentProgress` | `progress.awaitsOutcome` | + `progress.awaitsOutcomeSince?` — поздняя отметка шага, пока ждёт итога |
| «Итог по модулю», «Курс пройден» | исход и «Что дальше?» (`study-outcome.view.ts:24`–`:36`) | + строка «✍️ Ментор может написать отзыв о твоей учёбе — окно отзывов открыто 7 дн. …» |
| окна записанному платформой | «Ты покинул обучение», «Твой подопечный … покинул обучение» (`stream-fate-profile.ts:54`, `:58`, `:86`, `:96`) | «перестал учиться» по `leftBy: 'stopped'`; сам ушедший — как есть |
| читатели отзыва (экран ввода) | «его увидят адресат и участники потока» (`review-input.screen.ts:82`, `:129`, `write-reviews.story.ts:29`) | «его увидят адресат и все, кто откроет его профиль» (spec § 6) |

**Уходит** (Def, код, представление, регистрации, тесты, снимки): `ProgramFinishedNotificationDef` (3 примера), `MentorInvitedNotificationDef` (3), `SubjectInvitedNotificationDef` (3), методы приглашений профиля, тесты превью «уведомления отзывов — тексты» (`open-school-bot.preview.test.ts:1130`–`:1160`).

## 4. Что уже есть

- **Фасад задач** — `openTasks` (громко по умолчанию), `closeTasks`, `syncTasks` (лишние закрывает `cancelled`, `platform/domain/src/task/task-sync.dcs.ts:33`); исход `expired` объявлен (`task.state.ts`, `TaskOutcome`), пока не используется. `who-calls openTasks` — 6 реакций, `syncTasks` — 3 задания (`bunx dmg-core who-calls`): образцы ниже.
- **Образцы вида:** конверт — `StudentIdleTasks` (`platform/domain/src/stream/student-idle-tasks.ts`), `EnrollmentRequestTask`; ER «открыть» с потоком — `open-student-idle-task.er.ts` (domain + backend); ER «закрыть» по таблице событий — `close-idle-tasks.er.ts` (backend `:52`–`:75`); сверка — `SyncStudentTasksJob` («Ф6 добавит свой вид», `backend/stream/src/student/job/sync-student-tasks.job.ts:29`), `job.forEach` по видам.
- **«Ждёт итога» — одно правило:** `StudentProgressDqs.awaitsOutcome()` (`student-progress.dqs.ts:98`), в фактах сверки уже есть (`StudentIdleFacts.of`, `student-idle-facts.ts:29`–`:35`), в выходе `getStudentProgress` (`backend/stream/src/student/uc/get-student-progress.uc.ts:66`). Второго правила не пишем.
- **Окна:** «мои живые окна» с ролью, остатком и прогрессом — `getMyCampaigns` (`allowAll`, только свои: субъект из вызова; `backend/peer-review/src/review-campaign/uc/get-my-campaigns.uc.ts:41`–`:81`); прогресс — `CampaignFactsDqs.myFacts` (`campaign-facts.dqs.ts:54`); адресаты — `ReviewCampaignAr.targetIdsFor`; окно «ушёл» вернувшегося — `findByFate(…, 'left')` (`close-left-campaign.er.ts:26`).
- **Выход сторис назад в «Мои задачи»** — `keepStudent` (`platform/ui/src/streams/keep-student/keep-student.story.ts:28`–`:38`, выходы экрана — `keep-term.screen.ts:113`); действие может вернуть и адрес из `to`, и выход из `exits` (`node_modules/dmg-ui/packages/core/src/runtime/action-transition.ts:30`–`:50`) — итоги подряд и выход `back` живут в одном действии.
- **Экран — `start` второй сторис:** `studyStep` в `resumeStudy` и `myStudy` из `learning/shared/` (Ф4), `studyProgress`; правило места — NM-01 (`node_modules/dmg-ui/docs/reference/rules.md:153`: «экран двух сторис не в `shared/`»).
- **Вклады:** `studyStalledTask` (`platform/ui/src/learning/resume-study/study-stalled-task.plug.ts`) — образец перехода на `start` своей сторис и дела о себе (`take: {}`); `studentIdleTask` — «о ком», «дела нет» по отказам (D-OS-19 п. 3); кит `TaskCaseHost` (`frontend/app/src/task-case-host.test-kit.ts`).
- **Слова итога** — `ModuleOutcomeWords` (`frontend/app/src/module-outcome-words.ts`); срок окна — `REVIEW_WINDOW_DAYS.streamFate` (контракт отзывов, его уже читают `streams`: `stream-card.scode.ts:2`).
- **Чего не создаём:** второго правила «ждёт итога»; своего чтения окна (берём `getMyCampaigns`); своего «Нового дела»; нового экрана отзыва; события «окно закрылось».
- **Долг по узлам** (`git grep -n -i -E "peer-review|campaign|student-outcome|study-outcome|program-finished" -- docs/roadmap/debt docs/roadmap/discussion.md`):
  - **C-DEBT-112** — три пункта Места правятся касанием: JSDoc `write-reviews.story.ts` («меню, приглашение»), описание `peer-review.ui-module.ts` («только написание»), комментарий S02 `backend/.../get-my-campaigns.uc.ts:70` — пункты удаляются (триггер «правка файла из Места»);
  - **T-DEBT-27** — фрагмент «Ф6 (`frontend/`, ревью): `peer-review` `campaign-window.ts:33` (`isClosed`), `:27` (`isAbsent` глотает чужой код)» — файл переезжает, тест уровня-владельца (Т-1), фрагмент удаляется;
  - **C-DEBT-91** — рост файла задач: + дело на ждущего итога и два на окно; сверка отзывов зовёт `closeTasks` по окнам, истёкшим за 7 суток (§ 5.6); строка выпуска уже в `tasks.md`;
  - **DISC-OS-10** — приглашение ментору заменено «Новым делом», два сообщения на уход остаются (§ 13); **DISC-OS-8**, **DISC-OS-55** — пределы окна, дела наследуют.

## 5. Контракты

### 5.1. Потоки — вид «Пора поставить итог»

- `STREAM_TASK_KINDS.outcomeDue = 'stream.outcomeDue'`; `StreamTaskRefs.outcomeDue = v.object({ studentId, userId, streamId })` (описания — как у `studentIdle`). Тип `OutcomeDueRefs`, `OutcomeDueItem` — `stream-tasks.types.ts`.
- **Конверт** `OutcomeDueTask.of(refs, mentorId)` (`outcome-due-task.ts`, как `EnrollmentRequestTask`): ключ — `studentId`, исполнитель — ментор потока.
- **`StudentAr.programDoneAt(): Timestamp | undefined`** — поздний `completedAt` шагов записи (зачтённые синхронизацией — тоже: момент, когда программа стала пройденной); шагов с отметкой нет — `undefined`. Это `since` дела и для сверки, и для вклада.
- **`getStudentProgress`**: `progress.awaitsOutcomeSince: v.optional(F.timestamp('с какого момента запись ждёт итога: поздняя отметка шага; есть, когда ждёт'))` — `awaitsOutcome ? student.programDoneAt() : undefined`.
- **ER `openOutcomeDueTask`** на `StudentEvents.programFinished` → поток (`findById`; нет — `warn`, `ok`) → `openTasks` громко, конверт `OutcomeDueTask.of`. Подпись «Открыть ментору дело «Пора поставить итог»».
- **ER `closeOutcomeDueTask`** на `completed` → `done`; `abandoned` → `cancelled`. Снятие «ждёт итога» синхронизацией контента события не даёт — закрывает сверка (`cancelled`).
- **Сверка** — `SyncStudentTasksJob` += вид: из `findStudying()` и уже прочитанных потоков — `facts.awaitsOutcome` → `{...OutcomeDueTask.of(refs, mentorId), since: student.programDoneAt()}` (поля `since` нет, если `undefined`); поток не найден — пропуск. Описание Job — «…заявки в поток, дела простоя и итога».
- Описания событий: `programFinished` — «Потребители — дело ментору «Пора поставить итог» и закрытие дел простоя»; `completed` — + «закрытие дела итога». JSDoc `complete-step.uc.ts:15`.

### 5.2. Отзывы — снимок «как кончилась учёба»

```
StreamFatePayloadVo += {
  moduleOutcome: v.optional(F.picklist(MODULE_OUTCOMES, 'итог модуля на момент открытия окна «завершил»')),
  leftBy: v.optional(F.picklist(['self', 'stopped'], 'кто закончил учёбу в окне «ушёл»: сам или «перестал учиться» (платформа; прежние записи ментора)')),
}
```

- `MODULE_OUTCOMES` (`student.state.ts:176`) в контракте потоков сейчас нет — только тип `ModuleOutcome` (`contract.ts:136`): открыть список в `contract.ts` с «Кто/Зачем» (ARC-04) или взять схему поля `outcome` события `StudentEvents.completed`; имя типа — `StudentLeftBy` в `campaign-fields.ts`.
- `StudentFateDqs.forCompleted(event)` → `moduleOutcome: event.outcome`; `forAbandoned(event: {userId, who})` → `leftBy: who === 'self' ? 'self' : 'stopped'` (как признак `stopped_studying`, Ф5). `ReviewCampaignAr.create` кладёт оба в `payload`; геттеры `moduleOutcome`, `leftBy`.
- `ReviewCampaignEvents.created` — без изменений (реакциям задач хватает ключей).
- `getMyCampaigns` выход += `moduleOutcome?`, `leftBy?` (у прежних окон полей нет). Комментарий S02 (`:70` backend) — без ui-spec.

### 5.3. Отзывы — виды, конверт, реакции

- `PEER_REVIEW_TASK_KINDS = { mentorReview: 'peer-review.mentorReview', subjectReviews: 'peer-review.subjectReviews' }` (`peer-review-tasks.const.ts`; **не `peerReview.`** — вид задачи проверяет `^[a-z][a-z0-9-]*\.`, `task.state.ts:8`–`:14`, часть модуля без заглавных). `PeerReviewTaskRefs.<вид> = v.object({ campaignId, streamId, subjectId })`.
- **Конверт** `ReviewCampaignTasks` (`review-campaign/review-campaign-tasks.ts`): вход — `{campaignId, scopeId, subjectId, mentorId}` (их дают и payload `created`, и Ar); `mentorReview(c)` → `{key: campaignId, refs, executorIds: [mentorId]}`; `subjectReviews(c)` → `executorIds: [subjectId]` (адресат у субъекта всегда есть — ментор, `targetIdsFor`).
- **ER `openReviewTasks`** на `ReviewCampaignEvents.created` → `openTasks` дважды, громко (К-9: «отзыв — новое дело», spec § 6). `calls: [OpenTasksUcDef]`.
- **ER `closeReviewTasks`** на `ReviewEvents.created` и `StudentEvents.reinstated`, `calls: [CloseTasksUcDef]`, читает свои репозитории:

| Событие | `mentorReview` | `subjectReviews` |
|---|---|---|
| `review.created`, автор — ментор окна | `done` | — |
| `review.created`, автор — субъект, написано всем (`CampaignFactsDqs.myFacts`: `done ≥ total`) | — | `done` |
| `review.created`, автор — субъект, не всем | — | — |
| `reinstated`, окно «ушёл» пары есть | `cancelled` | `cancelled` |
| `reinstated`, окна нет | — | — |

  Кампании нет (`review.created` чужого окна не бывает) — `ok` без вызова. Отказ модуля задач — ответ реакции (лог), остаток чинит сверка.
- **Job `syncReviewTasks`** (`interval: DAY_MS`, `runAtStart: true`, `scans: [ReviewCampaignArDef]`, `calls: [SyncTasksUcDef, CloseTasksUcDef]`):
  1. репозиторий — окна с `expiresAt > at − 7 сут` (новый метод `findExpiringAfter(since)`); истёкшие (`isExpired(at)`) → `closeTasks` обоих видов исходом `expired` (повтор ничего не меняет);
  2. живые → `syncTasks` по виду: `mentorReview` — окна, где ментор не написал (`myFacts(mentorId).progress.done < total`); `subjectReviews` — где субъект написал не всем; `since` — `createdAt` окна.
  Окно, истёкшее раньше 7 суток (бот стоял дольше), закроет шаг 2 исходом `cancelled` — допустимо (§ 13). `job.forEach` — отказ одного шага не останавливает остальные.
- **Паспорт:** `dependsOn: [UserModuleDef, StreamModuleDef, TaskModuleDef]`, `reactions` += 2, `jobs` += 1; JSDoc модуля и § 7 концепции — с задачами.

### 5.4. Вклад «Пора поставить итог» (`mentoring`, `set-student-outcome/outcome-due-task.plug.ts`)

`key: STREAM_TASK_KINDS.outcomeDue`, `reads: [GetStudentProgressUcDef, GetStreamUcDef, GetUsersByIdsUcDef]`.

| Текст | Шаблон (spec SC-3, SC-10) |
|---|---|
| `title` | «🏁 {name} ждёт итога: программа модуля в потоке «{streamTitle}» пройдена» |
| `lines` | «Пора поставить итог: от него зависит, позовут ли человека на следующий модуль.» |
| `notice` | «{name} ждёт итога — программа пройдена» (без точки: её ставит «Новое дело») |

| Вариант | Вид | «что будет» |
|---|---|---|
| `outcome` «🏁 Поставить итог» | переход на `studentOutcome {streamId, studentId}` (`start` сторис `setStudentOutcome` своего модуля — UI-03) | «откроется экран итога: выберешь один из трёх, студент получит сообщение» (§ 13 — правка образца spec) |

- **Код:** `refs` по схеме → `getStudentProgress {studentId}`; `progress?.awaitsOutcome !== true` или `student.streamId !== refs.streamId` → «дела нет»; отказы `StudentErrors.NOT_FOUND`, `ACCESS_DENIED`, `UNAUTHORIZED` → «дела нет»; прочий отказ и отказ `getStream` — бросок; имя — `getUsersByIds`, нет — «Студент». `take: {who: userId, since: progress.awaitsOutcomeSince}` (нет — без `since`).

### 5.5. Экран итога — выход назад

- `StudentOutcomeScreenDef.exits`: `set` — «✅ Итог поставлен: {name} — модуль {words}.», `changed` — «✅ Итог изменён: {name} — модуль {words}.»; описание обоих — «Студент получит сообщение.»; `data` — `name` (имя или «Студент»), `words` (`ModuleOutcomeWords.of(outcome)`: «пройден», «пройден, но не освоен», «не пройден»).
- `SetStudentOutcomeStoryDef.outcomes.decided` — `exits: [set, changed]`, `after` — умолчание `back` (D-UI-96); JSDoc и описание сторис — «после итога — туда, откуда пришёл; итоги подряд — карточка следующего».
- Код (`afterOutcome`): `nextStudentId` есть — `StudentCardScreenDef.at(… nextStudentId)`, как было; иначе — выход (`set`, если `data.current` не было, иначе `changed`). «⬅️ К студенту» — без изменений. `to` действий — прежний (адрес следующего).
- Что видит ментор по входам: из «Мои задачи» — «Мои задачи» перечитаны, заметка над следующей карточкой; из карточки студента — та же карточка с заметкой (было — та же карточка без заметки); из прогресса — прогресс (было — карточка студента); путь пуст (старая ссылка) — «в начало» с заметкой (было — карточка). Решение — § 13.

### 5.6. Вклады отзывов (`peer-review`)

Общее: `reads: [GetMyCampaignsUcDef, GetStreamUcDef, GetUsersByIdsUcDef]`; `getMyCampaigns {filter: {scopeId: refs.streamId}}` → карточка с `campaignId === refs.campaignId` и своей ролью; нет, чужая роль или `progress.done ≥ total` → «дела нет»; отказ `UNAUTHORIZED` → «дела нет»; отказ `getStream` — бросок. Окно закрылось — карточек закрытых окон `getMyCampaigns` не отдаёт: «дела нет» сразу, задачу закроет сверка.

**Окончание учёбы** (`ending`, данные вклада; одно место — класс `FateEnding` в `frontend/peer-review/logic/src/shared/`):

| Окно | У ментора (после «закончилась») | У студента (первая строка) |
|---|---|---|
| `moduleOutcome` есть | «: модуль {ModuleOutcomeWords}» | «✍️ Учёба в потоке «{t}» закончилась: модуль {…}» |
| `leftBy: 'self'` | «: студент покинул учёбу» | «✍️ Ты покинул учёбу в потоке «{t}»» |
| `leftBy: 'stopped'` | «: студент перестал учиться» | «✍️ Ты перестал учиться в потоке «{t}»» |
| полей нет (окна до выпуска) | «» | «✍️ Учёба в потоке «{t}» закончилась» |

**`mentorReviewTask`** — `key: peer-review.mentorReview`.

| Текст | Шаблон (spec SC-4, SC-10) |
|---|---|
| `title` | «✍️ {name} — учёба в потоке «{streamTitle}» закончилась{ending}» |
| `lines` | «Напиши, что получалось и над чем стоит поработать. Отзыв открыт: в профиле подопечного его увидят все — и сам подопечный.» · «📅 Окно закроется через {daysLeft} дн.» |
| `notice` | «отзыв о подопечном — {name}, окно открыто {daysLeft} дн» |

Вариант `write` «✍️ Написать отзыв» — переход на `reviewInput {campaignId, recipientId: subjectId}` (`start` сторис `writeMenteeReview`); «что будет» — «откроется ввод отзыва; пока окно открыто, текст можно переписать». `take: {who: subjectId}`; `since` нет (spec SC-4 — без «⏳ Ждёт»).

**`subjectReviewsTask`** — `key: peer-review.subjectReviews`, дело о себе (`take: {}`).

| Текст | Шаблон (spec SC-8, SC-10) |
|---|---|
| `title` | «{endingLine}» (таблица выше) |
| `lines` | «{askLine}»: `total > 1` — «Напиши ментору и тем, кто учился с тобой, что было полезно и что мешало. Отзывы открыты: их увидят адресат и все, кто откроет его профиль.»; `total = 1` — «Напиши ментору, что было полезно и что мешало. Отзыв открыт: его увидят ментор и все, кто откроет его профиль.» · «✍️ Написано: {done} из {total}» · «📅 Окно закроется через {daysLeft} дн.» |
| `notice` | `total > 1` — «учёба в потоке «{streamTitle}» закончилась — напиши отзывы, окно открыто {daysLeft} дн»; `total = 1` — «… — напиши отзыв ментору, окно открыто {daysLeft} дн» |

Вариант `write` «✍️ Написать отзывы» — переход на `reviewCampaign {campaignId}` (`start` сторис `writeFateReviews`); «что будет» — «откроется список, кому можно написать».

### 5.7. Сторис отзывов и перенос экранов

- **`writeMenteeReview`** «Отзыв о подопечном»: `start: ReviewInputScreenDef`, `screens: [ReviewInputScreenDef]`, исходы `sent`, `updated` — выходы ввода, `after` — `back`; `leads: [WriteReviewsStoryDef]` (действие `hub` ввода ведёт на `start` хаба — UI-24). Вход — только вариант дела.
- **`writeFateReviews`** «Отзывы после потока»: `start: ReviewCampaignScreenDef`, `screens: [ReviewCampaignScreenDef, ReviewInputScreenDef]`, те же исходы, `leads: [WriteReviewsStoryDef]`.
- **Справка** `reviewGuide` в новые сторис не входит: у ввода и справки общая сторис `writeReviews` (UI-03 — общая сторис или старт), справка остаётся в `write-reviews/`.
- **Перенос** (NM-01): `reviewCampaign` — две сторис, `reviewInput` — три → описания в `platform/ui/src/peer-review/shared/`, коды и представления — в `shared/` своих слоёв по тем же именам, `campaign-window.ts` — рядом. Имена экранов и `params` не меняются: адреса в снимках бесед и ссылках прежние.
- Выход `sent` трёх сторис — `back` (UI-25 — одна цель). Из окна студента — назад в окно с заметкой, «Назад» беседы — в «Мои задачи».
- **Читатели отзыва** (spec § 6): `hint` ввода — «Напиши отзыв — его увидят адресат и все, кто откроет его профиль»; описание выхода `sent` и исходов `sent` трёх сторис — «Его увидят адресат и все, кто откроет его профиль.».
- `writeReviews`: JSDoc — входы «✍️ Написать отзывы» хабов учёбы и ментора и действие `hub` (C-DEBT-112); описание модуля `peer-review` — «написание и чтение отзывов, дела отзывов в «Моих задачах»» (C-DEBT-112).

### 5.8. Тексты окон (`stream-fate-profile.ts`)

- `ReviewCampaignFields` (`review-data.ts`) += `leftBy?` (описание — как в § 5.2); коды хаба, окна и ввода кладут его из карточки `getMyCampaigns`.
- `hubCardText`, `listIntro` получают `leftBy`; ветки ухода (`dropped`, у ментора — «не завершил»): `leftBy === 'stopped'` — новые тексты, иначе — прежние:
  - ментору, хаб: «Ты был ментором этого потока. Твой подопечный {name} перестал учиться — поделись наблюдениями: что можно было сделать иначе.»;
  - студенту, хаб: «Ты перестал учиться в этом потоке. Оставь отзыв ментору — что помогало, что мешало: школа учтёт это, а желающие пройти обучение смогут лучше понимать, что их ожидает.»;
  - ментору, окно: «Ты был ментором этого потока. Подопечный {name} перестал учиться — поделись наблюдениями: что удавалось, что можно было сделать иначе.» + прежний второй абзац;
  - студенту, окно: «Ты перестал учиться в этом потоке. Ментору и школе будет полезно понять, что помогало, а что мешало. Честный отзыв — лучший вклад в школу: тем, кто только выбирает обучение, он подскажет, чего от него ожидать.»
- `never_started` — как есть (верно для обоих инициаторов). Примеры экранов: `mentorStopped` (окно), хаба — карточка с `leftBy: 'stopped'`.

### 5.9. Строка об отзыве в итоге (`streams`, `studyOutcome`)

- `data` += `reviewWindowDays: F.int('срок окна отзывов в днях — строка об отзыве ментора')`; код кладёт `REVIEW_WINDOW_DAYS.streamFate` (контракт отзывов).
- Представление — абзац после текста (и у «🎉 Курс пройден»): «✍️ Ментор может написать отзыв о твоей учёбе — окно отзывов открыто {n} дн. Если напишет, придёт сообщение, а отзыв будет в «Отзывах потока» на карточке потока.» (spec SC-12). У `studyOutcomeChanged` строки нет.

### 5.10. Генератор

```bash
bunx dmg-core gen er stream.student open-outcome-due-task --calls task.openTasks --write
bunx dmg-core gen er stream.student close-outcome-due-task --calls task.closeTasks --write
bunx dmg-core gen er peer-review.review-campaign open-review-tasks --calls task.openTasks --write
bunx dmg-core gen er peer-review.review-campaign close-review-tasks --calls task.closeTasks --write
bunx dmg-core gen job peer-review.review-campaign sync-review-tasks --write   # форма — node_modules/dmg-core/docs/reference/gen.md, не сверено
bun run gen plug mentoring set-student-outcome outcome-due-task tasks/shared/task-kind
bun run gen story peer-review write-mentee-review
bun run gen story peer-review write-fate-reviews
bun run gen plug peer-review write-mentee-review mentor-review-task tasks/shared/task-kind
bun run gen plug peer-review write-fate-reviews subject-reviews-task tasks/shared/task-kind
```

Форма — бриф Ф4 § 5.10 (`node_modules/dmg-ui/docs/guides/gen-kinds.md`). Перенос экранов — руками, импорты по `git grep -n "write-reviews/review-campaign\|write-reviews/review-input\|write-reviews/campaign-window" -- platform frontend runners`. Удаление трёх уведомлений — по поиску § 2.

### 5.11. Новая форма для потребителей — таблица отказов

Новых форм объявления нет; новый ввод человека — нет (текст отзыва — прежний `createReview`).

| Неверное | Отказ или итог | Где ловится |
|---|---|---|
| вид `peerReview.mentorReview` | отказ схемы `TaskKind` при `openTasks` | Д-7 |
| `refs` вида не по схеме (лежащая задача) | «дела нет» (`v.safeParse` вклада) | З-2, З-3 |
| «▶️ К задаче» с чужим ключом | карточка ищется только среди своих (Ф2) | не случай фазы |

## 6. Сохраняемое поведение

Эталон — код на `b2320b04d` и его тесты.

1. Три итога, смена итога, подтверждения, «⬅️ К студенту», итоги подряд — карточка следующего (`student-outcome.scode.test.ts`, `mentoring.e2e.test.ts:119`).
2. Хаб отзывов, окно, ввод, перезапись, «Назад» ввода — окно (`peer-review-write.e2e.test.ts` тест 5).
3. «Новый отзыв» адресату и «Отзывы потока» (`peer-review-notifications.e2e.test.ts` «новый отзыв»).
4. «Итог по модулю», «Курс пройден», «итог изменён» — тексты и «Что дальше?» (`study-outcome.e2e.test.ts:132`–`:300`).
5. Окна отзывов: открытие по судьбе, повтор не плодит, возврат закрывает «ушёл» (`create-student-campaign.er.test.ts`, `close-left-campaign.er.test.ts`).
6. Дела простоя закрываются по `programFinished`, `completed`, `abandoned` (`close-idle-tasks.er.test.ts`).

## 7. Случаи

**Порядок работы.** Домен — по одному, красный → зелёный на каждый Д-*, П-*. UI — пачкой, как Ф1–Ф5: 1) базовая линия — `bun test runners/bot/tests/e2e/mentoring.e2e.test.ts runners/bot/tests/e2e/study-outcome.e2e.test.ts runners/bot/tests/e2e/peer-review-write.e2e.test.ts runners/bot/tests/e2e/peer-review-notifications.e2e.test.ts runners/bot/tests/e2e/streams-lapse.e2e.test.ts runners/bot/tests/e2e/streams-inactivity.e2e.test.ts` зелёные (`mentoring.e2e` «итог «Не пройден»» на `b2320b04d` — 1 pass, сверено); 2) красные З-*, Э-*, Н-*, Т-*, Е-*; 3) код; 4) удаление ушедшего; 5) снимки, документы.

### Домен — потоки

- Д-1 (`student.ar.test.ts`). `programDoneAt`: шаги с `completedAt` 10, 30, 20 → 30; зачтённый синхронизацией с поздним `completedAt` — его момент; шагов с отметкой нет → `undefined`.
- Д-2 (`get-student-progress.uc.test.ts`). Ждёт итога — `awaitsOutcomeSince` = поздняя отметка; не ждёт (шаги не все; итог поставлен; ушёл) — поля нет.
- Д-3 (`outcome-due-task.test.ts` или в тесте ER). `OutcomeDueTask.of` — ключ `studentId`, `refs` три поля, исполнитель — ментор.
- П-1 (`open-outcome-due-task.er.test.ts`). `programFinished` → `openTasks` громко (`quiet` нет) с конвертом; потока нет — `warn`, вызова нет, `ok`; отказ задач — ответ реакции.
- П-2 (`close-outcome-due-task.er.test.ts`, `test.each`). `completed` → `done`; `abandoned` (`self`, `platform`) → `cancelled`; ключ — `studentId`.
- П-3 (`sync-student-tasks.job.test.ts`). Вид `stream.outcomeDue`: ждущий итога в идущем потоке — элемент с `since` = поздняя отметка; не все шаги, итог поставлен, ушёл, заявка — нет; поток не найден — пропуск; вызов `syncTasks` вида — и с пустым списком; прежние три вида — без изменений.

### Домен — отзывы

- Д-4 (`student-fate.dqs.test.ts`). `forCompleted` `advanced`/`not_advanced`/`unfinished` → `moduleOutcome` тот же (`test.each`); `forAbandoned` `who: self` → `leftBy: 'self'`; `platform`, `mentor` → `'stopped'`.
- Д-5 (`review-campaign.ar.test.ts`). `create` с `moduleOutcome`/`leftBy` — в `payload`, геттеры; без них — геттеры `undefined`.
- Д-6 (`review-campaign.state.test.ts`, данные). Прежняя запись без полей — разбор успешен; новая запись → прежняя схема (копия в тесте) — успех, поля отброшены (откат); `leftBy: 'platform'` — отказ схемы (хранится только `self`/`stopped`).
- Д-7 (`peer-review-tasks.const.test.ts` или тест конверта). Оба вида проходят `TaskKind` (`v.safeParse`); `ReviewCampaignTasks.mentorReview` — исполнитель ментор, `subjectReviews` — субъект; ключ — `campaignId`, `refs` — `{campaignId, streamId, subjectId}`.
- П-4 (`get-my-campaigns.uc.test.ts`). Карточка несёт `moduleOutcome`/`leftBy` окна; у прежнего окна полей нет.
- П-5 (`create-student-campaign.er.test.ts`). `completed {outcome: not_advanced}` → кампания с `moduleOutcome: 'not_advanced'`; `abandoned {who: platform}` → `leftBy: 'stopped'`.
- П-6 (`open-review-tasks.er.test.ts`). `created` → два `openTasks` громко: `peer-review.mentorReview` ментору, `peer-review.subjectReviews` субъекту; отказ первого — ответ реакции.
- П-7 (`close-review-tasks.er.test.ts`, таблица § 5.3, `test.each`). Ментор написал → `mentorReview` `done`, `subjectReviews` не тронут; субъект написал 1 из 3 — вызова нет; 3 из 3 — `subjectReviews` `done`, `mentorReview` не тронут; `reinstated` с окном «ушёл» → оба `cancelled`; без окна — вызова нет; окно «завершил» вернувшегося не трогается.
- П-8 (`sync-review-tasks.job.test.ts`). Часы `at`: живое окно, ментор не писал, субъект 1 из 2 — оба элемента с `since` = `createdAt`; ментор написал — нет элемента ментора; субъект всем — нет; окно истекло 2 дня назад — `closeTasks` обоих видов `expired`; 8 дней назад — вызова нет; окно, закрытое возвратом (`expiresAt` в прошлом), — `expired` (повтор `closeTasks` закрытого не меняет); отказ одного шага не останавливает остальные.
- П-9 (`review-campaign.json-repo.test.ts`, `review-campaign.repo.fake.ts`). `findExpiringAfter(since)` — окна с `expiresAt > since`, по одному разу.

### Код UI — `RuntimeKit`

*Вклад итога (`outcome-due-task.pcode.test.ts`, кит `TaskCaseHost`).*

- З-1. Ждёт итога — `title` с именем и потоком, `lines`, `notice`; `take` — `who` (студент), `since` (`awaitsOutcomeSince`); вариант — адрес `studentOutcome {streamId, studentId}`. Не ждёт; запись другого потока; `NOT_FOUND`, `ACCESS_DENIED`, `UNAUTHORIZED` (`test.each`) — «дела нет»; отказ `getStream` — бросок; имени нет — «Студент»; `since` нет — `take` без него.

*Экран итога (`student-outcome.scode.test.ts`).*

- Э-1. Без `nextStudentId` итог впервые → выход `set` с `{name, words}`; при поставленном итоге → `changed`; с `nextStudentId` → адрес карточки следующего (как было); вход «по человеку» без следующего → выход; имени нет — «Студент»; отказ `NOT_COMPLETABLE` — перечитывание (как было).

*Вклады отзывов (`mentor-review-task.pcode.test.ts`, `subject-reviews-task.pcode.test.ts`, `fate-ending.test.ts`).*

- З-2. Ментор: живое окно, не написал — показ: `ending` по таблице § 5.6 (`test.each` пять строк, в том числе «полей нет»), «📅 … через {daysLeft} дн.», `notice`; адрес — `reviewInput {campaignId, recipientId: subjectId}`; `take.who` — субъект. Написал; окна нет среди моих (закрыто или чужое); роль `subject`; `UNAUTHORIZED` — «дела нет».
- З-3. Студент: живое окно, 1 из 3 — показ с «Написано: 1 из 3», `askLine` и `notice` для `total > 1`; `total = 1` — «Напиши ментору…», `notice` «напиши отзыв ментору»; адрес — `reviewCampaign {campaignId}`; `take` пуст; 3 из 3, окна нет, роль `mentor` — «дела нет».

*Тексты окон (`review-hub.view.test.ts`, `review-campaign.view.test.ts` или снимки).*

- Э-2. `leftBy: 'stopped'` — «перестал учиться» у ментора и студента в хабе и окне; `self` и без поля — прежние тексты; «покинул обучение» при `stopped` нет.

*Строка об отзыве (`study-outcome.ncode.test.ts`, представление).*

- Н-1. Данные — `reviewWindowDays: 7` у трёх исходов; представление — строка у `advanced`, `not_advanced`, `unfinished` и «Курс пройден»; у «итог изменён» строки нет.

*T-DEBT-27 (`campaign-window.test.ts`).*

- Т-1. `CampaignWindow.isAbsent`: `REVIEW_CAMPAIGN_NOT_FOUND`, `ACCESS_DENIED` — да; другой код — нет. `isClosed`: `daysLeft` 0 — да, 1 — нет.

*Снимки — превью бота.* Уходят 9 примеров (`programFinished` ×3, `subjectInvited` ×3, `mentorInvited` ×3). Меняются `studyOutcome` (все примеры — строка), `reviewHub`/`reviewCampaign` (новые примеры `stopped`). Ревьюер читает diff `.snap` — только эти; приём сборки diff без перестановки — сдача Ф5, комната А.

### e2e — `runners/bot/tests/e2e/outcome-reviews.e2e.test.ts` (мир `core-education`; Андрей `f0f0…`, Марина, ментор Алексей 1004)

Уровень — путь человека сквозь сборку: событие → реакция → задача → «Новое дело» → карточка → сторис владельца → назад.

- **Е-1. Итог из дела (SC-3, К-7).** Андрей отмечает последний шаг → Алексею ровно одно «📋 Новое дело: Андрей ждёт итога — программа пройдена.» («🏁 Студент прошёл программу» нет) → «▶️ К задаче» → карточка (строки «🏁 …», «⏳ Ждёт: с сегодня», ряды — `rowsOf`) → «🏁 Поставить итог» → экран итога → «✅ Пройден» → «Да» → «Мои задачи» с заметкой «✅ Итог поставлен: Андрей — модуль пройден.» (карточки итога нет). Андрею — «🎓 Итог по модулю» со строкой «✍️ Ментор может написать отзыв…».
- **Е-2. Отзыв ментора (SC-4, К-8, критерий плана).** После Е-1 Алексею одно «📋 Новое дело: отзыв о подопечном — Андрей, окно открыто 7 дн.» → «▶️ К задаче» → карточка «✍️ Андрей — учёба в потоке «JS Core — Поток 2» закончилась: модуль пройден» → «✍️ Написать отзыв» → ввод (кнопки — фактические) → текст → «Мои задачи» с «✅ Отзыв отправлен» и «Его увидят адресат и все, кто откроет его профиль.»; дела нет; задача `done` (чтение задач в домене); дело Андрея «Отзывы после потока» открыто.
- **Е-3. Отзывы студента (SC-8).** Андрею одно «📋 Новое дело: учёба в потоке «…» закончилась — напиши отзывы, окно открыто 7 дн.» → карточка «Написано: 0 из N» → «✍️ Написать отзывы» → окно → адресат → текст → окно с заметкой → «Назад» → «Мои задачи», «Написано: 1 из N»; написать оставшимся → дела нет. Отзыв студента дело ментора не закрывает (до Е-2 или в отдельном мире).
- **Е-4. Уход и возврат.** Андрей «🚪 Покинуть учёбу» → Андрею «Новое дело» «напиши отзыв ментору», Алексею — «отзыв о подопечном»; карточка ментора — «…закончилась: студент покинул учёбу»; Алексей возвращает Андрея → обе задачи закрыты `cancelled`, карточек нет.
- **Е-5. Окно закрылось.** Часы +7 сут — карточек отзывов нет сразу (вклад), задачи открыты; `world.restart()` (сверка при старте) — обе задачи `expired`; «Нового дела» нет. Нажатие «✍️ Написать отзыв» на сообщении карточки до закрытия — ответ фактический (`rowsOf`/текст; **не сверено**: скрытый вариант лежащего сообщения — «Кнопка устарела.» или перечитывание), домен не вызван.
- **Е-6. Выпуск (К-12).** Мир со ждущим итога и живым окном, задач нет → `world.restart()` → задачи трёх видов открыты, «Нового дела» нет, «📋 Мои задачи (N)» в меню.
- **Е-7. Лежащие сообщения.** Ссылка прежнего «Студент прошёл программу» (снимок ссылки) → прогресс; ссылка прежнего «Окно отзывов» → окно (экраны есть, имена прежние).

**Правка прежних e2e** (поведение то же, ожидания — новые сообщения и дела):

- `streams-lapse.e2e.test.ts` Л-2 (`:297`–`:309`): вместо приглашения «ушёл» — «📋 Новое дело: отзыв о подопечном…» ментору и «…напиши отзыв ментору…» Андрею; «Ничего не ждёт» → у обоих только дело отзыва (дела простоя закрыты — чтение задач по видам); карточка ментора — «студент перестал учиться».
- `streams-inactivity.e2e.test.ts` Е-2 Ф4 (`:241`–`:252`): после «🚪 Покинуть учёбу» заметка итога над следующей карточкой — «Отзывы после потока» или «Ничего не ждёт» (реакция вперегонки): закрепить дождавшись задачи отзыва, а «дела простоя закрыты» — чтением задач по виду.
- `mentoring.e2e.test.ts:144` («студенту ровно одно сообщение»): считать сообщения «Итог по модулю», а не все строки — «Новое дело» об отзывах приходит независимо.
- `peer-review-notifications.e2e.test.ts`: тесты приглашений (`:131`–`:175`) уходят — их пути в Е-2, Е-3; «новый отзыв» — остаётся, вход в окно — через дело.
- `peer-review-write.e2e.test.ts:64`–`:84`: ожидание `completeMarina` — «📋 Новое дело» обоим вместо приглашения.
- `study-outcome.e2e.test.ts:83`–`:131` («программа пройдена — ментору»): уходит, путь — Е-1.

**Не проверяем повторно:** правило «ждёт итога» — `StudentProgressDqs` (прежние тесты); права `createReview` и чтения окна — прежние тесты политики; «Новое дело» по виду — Ф2 (`new-case.ncode`); тексты дословно — снимки и З-*; таблица закрытия — П-7, e2e — по одному пути.

**Пересмотр тестов** (TST-08):

| Уходит | Что защищал | Где покрыто |
|---|---|---|
| `program-finished.ncode.test.ts` | имя и поток от имени ментора; нет имени — «Студент»; ссылка на прогресс | З-1 (имя, поток, «Студент»), Е-1 (путь ментора), Е-7 (лежащая ссылка) |
| `mentor-invited.ncode.test.ts`, `subject-invited.ncode.test.ts` | поток от имени получателя, исход из payload, ссылка на окно | З-2, З-3 (поток, исход, адрес), Е-2, Е-3 |
| превью «уведомления отзывов — тексты» (`:1130`–`:1160`) | «прошёл» и «не прошёл» — один текст приглашения | приглашений нет; окончание учёбы — З-2 (`ending`) |
| `peer-review-notifications.e2e` — два теста приглашений | итог → окно → ссылка → кампания, адресаты | Е-2, Е-3 |
| `study-outcome.e2e` — «программа пройдена — ментору» | событие → сообщение → ссылка на прогресс | Е-1, Е-7 |

Прочие тесты затронутых модулей — без удаления; удалённое сверх таблицы — строкой в сдаче.

## 8. Критерии приёмки фазы

Ожидаемые итоги «было» — прогоны на `b2320b04d`.

1. `bun run check` — зелёный (гейт фазы `agent-gate`).
2. Отзыв студента закрывает своё дело только при последнем адресате и не закрывает дело ментора (П-7, Е-3); возврат студента закрывает оба дела окна «ушёл» (П-7, Е-4); истёкшее окно — исход `expired` (П-8, Е-5).
3. e2e: итог → «Новое дело» об отзыве → «✍️ Написать отзыв» → ввод → назад в «Мои задачи», дело ушло (Е-1, Е-2); `bun test runners/bot/tests/e2e/outcome-reviews.e2e.test.ts` — Е-1…Е-7 зелёные; правленые файлы § 7 — зелёные.
4. «Пора поставить итог»: громко по `programFinished`, тихо сверкой, уходит с итогом, уходом и снятием «ждёт итога» (П-1…П-3, Е-1, Е-6).
5. Итог студенту — строка об отзыве у трёх исходов и «Курс пройден», у смены итога — нет (Н-1, Е-1).
6. `bun run arch:check` — 0 и без цикла: `peer-review` → `task`, у `task` `dependsOn: []` (`platform/domain/src/task/task.module.ts:20`), `stream` → `task` уже есть (`stream.module.ts:111`).
7. `git grep -n -E "ProgramFinishedNotificationDef|MentorInvitedNotificationDef|SubjectInvitedNotificationDef|mentorInvite\(|subjectInvite\(" -- platform frontend runners ':!*.snap'` — пусто (было 57 строк на `b2320b04d` — та же команда с `| wc -l`).
8. `git grep -n -i "участники потока" -- platform/ui/src/peer-review/shared platform/ui/src/peer-review/write-reviews platform/ui/src/peer-review/write-mentee-review platform/ui/src/peer-review/write-fate-reviews` — пусто (было 3: `review-input.screen.ts:82`, `:129`, `write-reviews.story.ts:29`); «покинул обучение» в `stream-fate-profile.ts` — только в ветках `leftBy` не `stopped` (Э-2).
9. `git grep -n "peerReview\." -- platform backend frontend` — пусто (вид — `peer-review.`).
10. `bun run docs:check`, `bunx dmg-core docs --check`, `bun run docs:gen:check` — зелёные; документы § 9.
11. Правила фазы: MAN-04, MAN-06, MAN-08, NM-01 (экраны двух сторис в `shared/`), UI-03, UI-04, UI-05, UI-24, UI-25, UI-44…UI-47, TST-02, TST-08, TST-09, D-OS-19.
12. C-DEBT-112 — три пункта удалены; T-DEBT-27 — фрагмент `campaign-window.ts` удалён (Т-1).

## 9. Документы

Места — тем же поиском, что в § 2. Связь «отзывы → задачи» живёт в `platform/domain/docs/peer-review.md` § 7; остальные — ссылкой.

| Документ | Что |
|---|---|
| `platform/domain/docs/peer-review.md` | § 2 — кампания запоминает ещё, чем кончилась учёба (итог модуля, «покинул» / «перестал учиться»); § 4 `:42` — исход читают экраны и дела (без «приглашения»); § 5 — дела открывает реакция на «окно открыто»; § 7 `:67` — уведомление модуля — только «новый отзыв»; `:69` — «Задачи»: зависит от `task` (D-OS-19), два вида, реакции открыть/закрыть, сверка с исходом «истекло» и окном в 7 суток; § 8 `:73` — убрать «приглашения делами» |
| `platform/domain/docs/stream.md` | § 4 `:39`–`:41` — «ждёт итога» даёт дело ментору: реакция на событие, сверка по состоянию, момент — поздняя отметка шага |
| `platform/domain/docs/task.md` | § 6 `:49` — виды: + `stream.outcomeDue`, `peer-review.mentorReview`, `peer-review.subjectReviews`; исход «истекло» — у отзывов |
| `platform/ui/docs/tasks.md` | § 1 `:11` — уведомления, которые заменило «Новое дело» (+ три); § 5 `:39` — вклады `mentoring` (`outcomeDueTask`), `peer-review` (два) |
| `platform/ui/docs/peer-review.md` | `:19` — вход «Мои задачи»: две сторис из дел (ментор — ввод, студент — окно); `:46` — `tasks`; `:50` — «Впереди» без «приглашений делами»; `:51` — DISC-OS-10 словами «Новое дело»; экраны окна и ввода — в `shared/` |
| `platform/ui/docs/mentoring.md` | `:43` — к итогу ведут и дело «Пора поставить итог»; после итога — назад, итоги подряд — следующий; `:50` — Т3 сделано |
| `platform/ui/docs/streams.md` | `:54` — `tasks`; «Итог по модулю» — строка об отзыве |
| `docs/roadmap/debt/code.md`, C-DEBT-112 | три пункта (§ 4) |
| `docs/roadmap/debt/tests.md`, T-DEBT-27 | фрагмент `campaign-window.ts` |
| `docs/decisions.md`, D-OS-19 | не затронуто: решение общее для владельцев, отзывы — тот же фасад (подпись architect — при закрытии) |
| комментарии кода (§ 2) | `review-campaign.events.ts:11`, `:21`, `contract.ts:51`, `peer-review.module.ts:17`–`:22`, `student.events.ts:83`, `complete-step.uc.ts:15`, `set-student-outcome.story.ts:5`–`:8`, `student-outcome.scode.ts:33`–`:44`, `sync-student-tasks.job.ts` (оба), `campaign-profiles.types.ts` |
| `docs/state/` | `bun run docs:gen` |
| лист голоса, `tasks-system.md` | не в фазе — Ф7 |

## 10. Данные и доступ

**Данные** (data-keeper). Триггеры: новое поле состояния кампании; новые виды задач и задание сверки (рост `task/tasks.json`); уходят уведомления, на которых лежат кнопки; экраны переезжают по путям. Живые данные не читались; формат — по коду: `ReviewCampaignState` и `StreamFatePayloadVo` — `v.object` (лишние поля отбрасываются, `review-campaign.state.ts:5`, `:23`); прежняя схема того же `valibot` отбрасывает незнакомое поле — вывод спайка Ф5 (`5-term-abandon.md` § 10, `lapseWarnings`), закрепляет Д-6.

| Поле | Было | Станет | Новый код читает старое | Старый код читает новое (откат) | Действие |
|---|---|---|---|---|---|
| кампания: `payload.moduleOutcome?`, `payload.leftBy?` | нет | снимок на открытии | да: нет — окончание без хвоста (§ 5.6) | да: отбрасываются; первой записью прежним кодом теряются — показ без хвоста | Д-6 |
| задачи: `stream.outcomeDue`, `peer-review.*` | — | + 3 вида | да | да: строка вида; прежний экран — «реши по сообщению»; сверок этих видов нет — задачи висят открытыми | рост — C-DEBT-91 (строка выпуска) |
| снимки бесед и ссылки на `reviewCampaign`, `reviewInput` | путь `write-reviews/` | путь `shared/` | да: адрес — имя экрана и `params`, они прежние | — | Е-7 |
| ссылки лежащих «Студент прошёл программу», «Окно отзывов…» | экран прогресса, окно | экраны есть | открываются | — | Е-7 |
| снимки бесед на `studentOutcome` | без выходов | + выходы | да: `params` прежние | — | — |

- **Путь.** Скрипта миграции нет, лежащие записи не переписываются. На выпуске сверки при старте тихо заводят дела ждущим итога и по живым окнам (К-12): ментор, уже написавший, дела не получит; студент, написавший всем, — тоже.
- **Сколько и чьих.** `data/peer-review/` (кампании — меняются только новые), `data/task/tasks.json`, `data/conversations/`, `data/links/` — вне git (`docs/guides/ops/data.md`, «Каталоги»). Сколько дел заведёт выпуск — **не сверено** (живые данные): строка выпуска «число открытых задач по видам после первой сверки» уже в `tasks.md`, виды — + три. Сверка отзывов каждые сутки зовёт `closeTasks` по окнам, истёкшим за 7 суток (≤ 2 вызова на окно, каждый читает весь файл задач — C-DEBT-91).
- **Обратимость.** Откат ниже Т3 — обычный по этой фазе: значений словарей, которые прежний код не прочтёт, нет (ломающее — `platform`, Ф5, скрипт отката есть). Бэкап — шаг `deploy.sh`.
- **Идущее.** Окна, открытые до выпуска (≤ 7 суток), — без снимка: карточка «учёба … закончилась» без хвоста; приглашения по ним уже пришли — «Новое дело» по ним не придёт (сверка тихая).

**Доступ** (security-auditor). Триггеры: новый вызывающий команд задач (реакции и задание отзывов), новые чтения во вкладах, сведения об окончании учёбы.

| Что открыто | Сценарий злоупотребления | Чем грозит | Вероятность | Чем закрыто |
|---|---|---|---|---|
| закрыть дело-отзыв | человек закрывает чужое дело (или своё без отзыва) | дело исчезает без решения | низкая | `closeTasks`, `syncTasks` — `callers: ['system']`; закрывают только реакции и сверка по фактам окна (П-7, П-8) |
| написать отзыв по ссылке дела | подставить в `reviewInput` чужое окно или адресата | отзыв не тому | низкая | `createReview` — `isCampaignAuthor`, `windowOpen`, `recipientAllowed` (без изменений); экран ввода читает адресатов политикой автора — чужое окно «missing» |
| карточка дела-отзыва | увидеть чужие окна | — | низкая | `getMyCampaigns` — только свои (субъект из вызова, `get-my-campaigns.uc.ts:41`); «▶️ К задаче» — только свои задачи (Ф2) |
| карточка «ждёт итога» | посторонний видит прогресс | — | — | дело только у ментора потока (исполнитель); `getStudentProgress` публичен решением Нурболата 2026-11-28 (описание UC); `awaitsOutcomeSince` выводится из шагов, уже открытых в `StudentView` |
| `leftBy`, `moduleOutcome` | раскрыть, как кончилась учёба | — | — | те же факты открыты на карточке человека («🚪 Покинул учёбу», итог — ценность 3, D-OS-10); видят только авторы окна |
| поставить итог из дела | — | — | — | `completeStudent` — `canComplete` (без изменений) |

След: отзыв — `createReview` в логе операций; закрытия задач — реакции и прогон Job в том же логе.

## 11. Не покрыто платформой

- **Переход варианта — только на `start` сторис модуля вклада** (UI-03): вход в ввод и окно — две новые сторис по прецеденту второй сторис (Ф4), цена — перенос двух экранов в `shared/`. Заявки нет.
- **Лежащая кнопка скрытого варианта** (карточка отзыва после закрытия окна) — ответ канала закрепляет Е-5; если «дефект беседы» — случай в заявку agora R-43 (лежащие кнопки, координатор).
- Остальное — средствами проекта.

## 12. Комнаты

**Предложение — две комнаты Opus по очереди, граница — контракт § 5.1–5.3; гейт зелёный на границе.**

- **Комната А — домен и прикладной слой:** § 5.1–5.3; Д-1…Д-7, П-1…П-9; описания событий, JSDoc домена, концепции `peer-review.md`, `stream.md`, `task.md`; правка e2e, которые краснеют от новых дел (Л-2 `streams-lapse`, Е-2 Ф4 `streams-inactivity`, счёт сообщений `mentoring.e2e:144`) — проверкой задач по видам в домене, без текстов карточек. Сдача — § 14, «Часть А».
- **Комната Б — UI и e2e:** § 5.4–5.9; З-*, Э-*, Н-1, Т-1, Е-1…Е-7; перенос экранов, уход трёх уведомлений (Def, код, представления, тесты, 9 снимков, регистрации), остальные правки e2e § 7, документы UI § 9, C-DEBT-112, T-DEBT-27. Начинает с «Части А» сдачи, spec не читает.
- **Граница по гейту** (урок Ф4): новых UC нет — UI-11 молчит (`getMyCampaigns`, `getStudentProgress` уже читают экраны); новых событий нет — MAN-06 молчит; новые виды без вклада — карточка «реши по сообщению» и «📋 Новое дело.» без строки, гейт это не ловит. **Не сверено прогоном**: комната А гоняет гейт, красный — эскалация менеджеру, обходов не делает.
- Между комнатами ветка шлёт и приглашения, и «Новое дело» без строки — только в ветке, выпуска нет.
- **Одна комната** — если менеджер ценит сквозные Е-1, Е-2 выше контекста; объём ближе к Ф4 (домен двух модулей, три вклада, две сторис с переносом, уход трёх уведомлений).
- Ревью — отдельной комнатой после Б (reviewer; architect — связь отзывы → задачи; data-keeper — снимок кампании, Д-6; security-auditor — закрытие дел; voice — тексты § 5.4–5.9).

## 13. Риски, решения, вопросы, вердикты

### Риски

- **Порядок реакций** (`node_modules/dmg-core/docs/guides/event-reaction.md`, «Порядок реакций»). После итога выход `back` перечитывает «Мои задачи» раньше, чем закрыто дело итога и открыто дело-отзыв: вклад итога решает по записи («дела нет» сразу), дело-отзыв появится после «Нового дела». После записи отзыва — то же: вклад решает по прогрессу окна.
- **Два сообщения на одно событие:** студенту на итог — «Итог по модулю» и «Новое дело» об отзывах; ментору на уход — «покинул учёбу» / «Записали…» и «Новое дело» об отзыве (DISC-OS-10 — было то же с приглашением). Порядок не задан; e2e ждут по тексту.
- **Счётчик меню после закрытия окна.** Карточку вклад прячет сразу, а задача закрывается сверкой — до суток «📋 Мои задачи (N)» может считать её (как дела, снятые без события, в Ф1–Ф5). Кандидат — Т4 или сверка в момент `expiresAt`.
- **Дело студента живёт до недели**, если он не напишет всем 14 соученикам (spec § 6: отказа «не буду писать» нет — Т4).
- **Исход закрытия при сбое реакции:** окно, закрытое возвратом, при упавшей реакции закроет сверка исходом `expired`, а не `cancelled`; окно, истёкшее при простое бота дольше 7 суток, — `cancelled`. Для Т4 («сколько истекло») — погрешность.
- **Переход после итога с других входов** (§ 5.5) — с прогресса теперь назад на прогресс, со старой ссылки — «в начало».
- **Перенос экранов** в `shared/` трогает импорты трёх слоёв (NM-01) — механический риск, гейт ловит.

### Решено без человека

| Вопрос | Выбранное | Как переиграть |
|---|---|---|
| имя видов отзывов (tech-lead) | `peer-review.mentorReview`, `peer-review.subjectReviews`: `peerReview.` не проходит `TaskKind` | — |
| вход из дела-отзыва (tech-lead UI, ux) | две сторис: ментор — сразу ввод (spec SC-4 «откроется ввод отзыва»), студент — окно (SC-8); справка — не в новых сторис (общая сторис с вводом есть) | дёшево: одна сторис с окном — ментору лишнее касание |
| выход после итога (tech-lead UI, ux) | выход `back` для всех входов, кроме «итогов подряд»; экран не знает, откуда пришли (D-UI-96) | дёшево: параметр входа «из дела» и выход только для него |
| текст заметки после итога (voice) | «✅ Итог поставлен: {name} — модуль {слова итога}.» / «✅ Итог изменён: …», «Студент получит сообщение.» | дёшево: текст |
| «что будет» у «🏁 Поставить итог» (ux, voice) | «откроется экран итога: выберешь один из трёх, студент получит сообщение» — образец spec SC-3 обещал «прогресс, история шагов», которых на экране итога нет (`student-outcome.view.ts:34`–`:58`); правило «Обещание» | дёшево: текст; правка образца SC-3 — ux (вопрос менеджеру 3) |
| как кончилась учёба на карточке (data-keeper, tech-lead) | снимок в кампании (`moduleOutcome?`, `leftBy?`), как исход: 4 значения исхода не различают «не освоен»/«не пройден» и кто закончил; чтение записи потока показало бы нынешнее, а не на момент окна (DISC-OS-8) | средне: новое значение словаря исхода (ломает откат) или чтение потока |
| окна до выпуска без снимка (voice) | «учёба … закончилась» без хвоста | — |
| закрытие истёкших (architect, tech-lead) | `closeTasks` исходом `expired` по окнам, истёкшим за 7 суток, затем `syncTasks` живых; старше — `cancelled` сверкой | дёшево: исход лишних во входе `syncTasks` |
| «ждёт итога с…» (tech-lead) | поздняя отметка шага — `StudentAr.programDoneAt`, наружу — `getStudentProgress.awaitsOutcomeSince`; вклад не считает сам | дёшево |
| чтение вклада итога (security-auditor) | `getStudentProgress` (публичен) + исполнитель — ментор по задаче; своего чтения с политикой не заводим | дёшево: UC с политикой ментора |
| устаревшая карточка-отзыв (voice, ux) | текст экрана ввода «⌛ Возможность написать отзыв уже закрыта.» вместо образца spec «ℹ️ Окно отзывов закрылось» — одно значение одним текстом | дёшево |
| `notice` и строка студента с одним адресатом (voice) | «напиши отзыв ментору», «Напиши ментору, что было полезно…» | дёшево |
| «Новое дело» студенту после своего «Покинуть учёбу» (ux) | громко: отзыв — новое дело, не продолжение действия (spec § 6, как у ментора после итога) | дёшево: `quiet` по `leftBy: 'self'` |
| слова окон записанному платформой (voice, product) | «перестал учиться» по `leftBy: 'stopped'`; ушедшему сам — прежнее «покинул обучение» (слово «обучение» — работа «Отзывы») | дёшево |
| срок окна в строке итога (tech-lead UI) | `REVIEW_WINDOW_DAYS` в данных уведомления, не число в тексте | — |
| две комнаты (менеджер решает) | предложение § 12 | — |

### Вопросы

*Человеку* — нет: поведение по утверждённому spec, данные — только новые необязательные поля, откат не ломается; уточнения текстов — правило «Обещание» и одна правда (выше).

*Менеджеру и координатору:*

1. **Уточнения плана** (§ 1, § 3, § 4 Ф6, § 5, § 6): расхождение 5 — две сторис отзывов (ментор — ввод, студент — окно), окно и ввод — в `shared/`; расхождение 7 — по коду выход сторис итога не `back`: исходов у сторис нет, все итоги ведут на карточку студента (`set-student-outcome.story.ts:24`, `student-outcome.scode.ts:116`) — добавляется выход `back`, итоги подряд — как были; § 3 «Отзывы → задачи» — виды `peer-review.mentorReview`, `peer-review.subjectReviews` (не `peerReview.`), ER `openReviewTasks`, `closeReviewTasks` (запись отзыва и возврат), Job `syncReviewTasks` с окном 7 суток, метод репозитория, снимок `moduleOutcome?`/`leftBy?` в кампании и в `getMyCampaigns`; § 3 «Потоки — виды» — ER `openOutcomeDueTask`, `closeOutcomeDueTask`, `StudentAr.programDoneAt`, `getStudentProgress.awaitsOutcomeSince`; «Контракты между слоями» — чтения вкладов: итог — `getStudentProgress`, отзывы — `getMyCampaigns`; § 5 — строка кампании; § 6 — строка «закрыть дело-отзыв».
2. **Комнаты** — две или одна (§ 12).
3. **spec SC-3, SC-4** — образцы «что будет» у «Поставить итог» и текст устаревшей карточки отзыва (Решено без человека) — правка ux точечно, обратная петля.
4. **Кандидат в журнал:** счётчик «Мои задачи (N)» до суток считает дело-отзыв истёкшего окна (§ 13, «Риски») — Т4 или сверка в срок окна.


**Ответы менеджера (2026-12-16):**
- Уточнения плана — внесены: § 1 расхождения 5 и 7 (две сторис отзывов, экраны в `shared/`; выходы итога `set`/`changed` с `after: back`), § 3 «Потоки — виды» (ER дела итога, `programDoneAt`, `awaitsOutcomeSince`, `MODULE_OUTCOMES` в контракте), «Отзывы → задачи» (виды `peer-review.*`, ER, `syncReviewTasks` с окном 7 суток, `findExpiringAfter`, снимок `moduleOutcome?`/`leftBy?`), UI «Вклады», «Контракты между слоями» (чтения вкладов), § 4 Ф6 «Бриф», § 5 (строка кампании), § 6 (строка «закрыть дело-отзыв»).
- Комнаты — две Opus по очереди, граница — § 5.1–5.3 (§ 12). Гейт на границе красный — как в Ф4: `wip`-коммит, комната Б на том же дереве, итог одним коммитом; обходов (`visible: false` и т. п.) нет.
- spec SC-3 («что будет» у «🏁 Поставить итог») и SC-4 шаг 3 (текст устаревшей карточки) — внесены с пометкой «Уточнено на брифе Ф6».
- Кандидат в журнал — счётчик «📋 Мои задачи (N)» до суток считает дело-отзыв истёкшего окна (Т4 или сверка в срок окна).
- Вопросов человеку нет — координатору сообщено вместе с началом реализации.

### Вердикты

- **tech-lead домена и прикладного слоя:** согласен — оба вида по контракту D-OS-19 (конверт одним правилом, ER открыть/закрыть, сверка); «ждёт итога» — прежнее правило, момент — одно место в Ar; снимок окончания — в кампании рядом с исходом. Замечание — уточнения плана (вопрос 1).
- **tech-lead UI:** согласен — три вклада по образцам Ф4, две сторис по прецеденту второй сторис с переносом двух экранов, выход итога `back` с сохранёнными «итогами подряд», уход трёх уведомлений перечислен. Замечание — ответ лежащей кнопки скрытого варианта не сверен (Е-5).
- **test-designer (домен и UI):** согласен — каждый критерий плана Ф6 закреплён случаем (§ 8 со ссылками); таблица закрытия — П-7, e2e — один путь на сценарий; удалённое — таблицей; правка прежних e2e — проверкой задач по видам, а не текстами, чтобы граница комнат не краснела.
- **architect:** согласен — новая связь `peer-review` → `task` тем же фасадом (D-OS-19), без цикла (`task` ни от кого не зависит); событий модуль не добавляет (MAN-08); одна сверка вида на сборку. Замечание — DISC-OS-10 при закрытии: третьего сообщения нет, но «Новое дело» об отзыве — уже реакция третьего модуля на уход.
- **data-keeper:** согласен — лежащие окна и записи не переписываются, новые поля необязательные и отбрасываются прежней схемой (Д-6); на выпуске дела заводит сверка тихо; адреса экранов прежние. Замечание — число дел на выпуске не сверено (строка выпуска есть).
- **security-auditor:** согласен — закрывают дела только реакции и сверка (`callers: ['system']`), отзыв пишет только автор окна (политика без изменений), вклады читают только свои окна; сведения об окончании учёбы и так открыты.
- **product (основатель):** согласен — Алексей US-4, US-5, Ержан US-2, US-6 закрыты делами со сроком окна; Тимур и Марина узнают об отзыве из итога без обещания; записанный платформой не читает «покинул обучение». Замечание — счётчик меню после закрытия окна (вопрос 4).
- **ux:** согласен — из дела итога и отзыва — назад в «Мои задачи», из окна студента — назад в окно, «Назад» — к делу; тупиков нет. Замечание — переход после итога с прогресса меняется (назад на прогресс), принимаю: «туда, откуда пришёл».
- **voice (Асель):** согласен — тексты § 5.4–5.9 из spec после голоса; новые — заметки итога, окончания учёбы без хвоста, строки с одним адресатом, «перестал учиться» в окнах; проверить на ревью; «обучение» и «забросил» в отзывах — работа «Отзывы».

## 14. Сдача


### Комната А — домен и прикладной слой

**Статус:** готово. Гейт фазы `agent-gate` — зелёный (код 0, 40.4 с): `docs:check`, `docs:links`, `docs:gen:check`, `lint`, `tslint`, `arch:check`, `gen:e2e`, `test` — ok; `bun test` целиком — 6319 pass, 0 fail (606 файлов). Граница § 12 по гейту не красная: `arch:check` — 0 нарушений (UI-11 и MAN-06 молчат — новых UC и событий нет; связь `peer-review` → `task` без цикла). Подсказка гейта — затронут формат хранения (`review-campaign.state.ts`, репозитории кампаний): взгляд data-keeper — Д-6 и § 10.

**Сделано (по § 5.1–5.3):**
- потоки: вид `STREAM_TASK_KINDS.outcomeDue = 'stream.outcomeDue'`, `StreamTaskRefs.outcomeDue {studentId, userId, streamId}`, типы `OutcomeDueRefs`, `OutcomeDueItem`; конверт `OutcomeDueTask.of(refs, mentorId)` (`platform/domain/src/stream/outcome-due-task.ts`); `StudentAr.programDoneAt()` — поздний `completedAt` шагов, зачтённые тоже; `getStudentProgress` — `progress.awaitsOutcomeSince?` (есть, когда `awaitsOutcome`);
- реакции `openOutcomeDueTask` (на `programFinished`, громко; потока нет — `warn`, `ok`) и `closeOutcomeDueTask` (`completed` → `done`, `abandoned` → `cancelled`) — Def, `backend`, регистрации `stream.module.ts` обоих слоёв, `contract.ts`; сверка `SyncStudentTasksJob` += четвёртый вид (`facts.awaitsOutcome` из уже считаемых фактов обхода, `since` — `programDoneAt`), описание Job — «…дела простоя и итога»;
- отзывы: `StudentLeftBySchema`/`StudentLeftBy` (`campaign-fields.ts`); `StreamFatePayloadVo += moduleOutcome?, leftBy?`; `StudentFateDqs.forCompleted` → `moduleOutcome`, `forAbandoned({userId, who})` → `leftBy` (`self` → `self`, иначе `stopped`); `ReviewCampaignAr.create` кладёт оба в `payload` только если переданы, геттеры `moduleOutcome`, `leftBy`; `createStudentCampaign` передаёт снимок; `getMyCampaigns` — карточка `+ moduleOutcome?, leftBy?`, комментарий S02 переписан;
- виды `PEER_REVIEW_TASK_KINDS` (`peer-review.mentorReview`, `peer-review.subjectReviews`), `PeerReviewTaskRefs.<вид> {campaignId, streamId, subjectId}` (`peer-review-tasks.const.ts`), типы `ReviewTaskRefs`, `ReviewTaskItem`, `ReviewTaskWindow` (`peer-review-tasks.types.ts`); конверт `ReviewCampaignTasks.mentorReview/subjectReviews` (ключ — окно);
- реакции `openReviewTasks` (на `ReviewCampaignEvents.created`, два `openTasks` громко; отказ первого — ответ, второго вызова нет) и `closeReviewTasks` (на `ReviewEvents.created` и `StudentEvents.reinstated`, таблица § 5.3); Job `syncReviewTasks` (`interval: DAY_MS`, `runAtStart`, `scans: [ReviewCampaignArDef]`, `calls: [SyncTasksUcDef, CloseTasksUcDef]`): окна `findExpiringAfter(at − 7 сут)`, истёкшие → `closeTasks` обоих видов `expired`, живые → `syncTasks` по виду, `since` — `createdAt`; метод репозитория `findExpiringAfter(since)` (порт, JSON, фейк); паспорт — `dependsOn` += `TaskModuleDef`, `reactions` += 2, `jobs` += 1, JSDoc модуля и резолвера;
- описания: `programFinished`, `completed` (+ закрытие дела итога), `ReviewCampaignEvents.created` (без «UI приглашает»), JSDoc `complete-step.uc.ts`, `contract.ts` отзывов; концепции `platform/domain/docs/peer-review.md` (§ 2 снимок, § 4, § 5 дела, § 7 «Задачи» вместо «от задач не зависит», § 8), `stream.md` § 4 (дело ментору, момент), `task.md` § 5 (исход «истекло» — у отзывов), § 7 (три вида); `docs/state/` — `docs:gen` (11 файлов).
- e2e (проверкой задач по видам, без текстов карточек): Л-2 `streams-lapse` — вместо «дел нет» и «Ничего не ждёт» у обоих — виды открытых дел: Андрею `peer-review.subjectReviews`, ментору `peer-review.mentorReview` (дела простоя закрыты); Е-2 Ф4 `streams-inactivity` — заметка итога одна, Андрею открыто только `peer-review.subjectReviews`; `mentoring.e2e` — «ровно одно» считает сообщения «🎓 Итог по модулю». Общий помощник — `runners/bot/tests/helpers/open-task-kinds.ts` (`openTaskKinds`, `settledTaskKinds`).

**Отступления (с причиной):**
- `MODULE_OUTCOMES` открыт в контракте потоков (`platform/domain/src/stream/contract.ts`, «Кто/Зачем») — бриф § 5.2 допускал и его, и схему поля события; так `StreamFatePayloadVo` и выход `getMyCampaigns` берут словарь без копии.
- `DAY_MS` перенесён из `review-campaign.ar.ts` в `review-campaign/constants.ts` (его берут Ar и Def Job), там же `EXPIRED_TASKS_LOOKBACK_DAYS = 7` — «7 суток» сверки одним именем.
- `StudentFateDqs.forAbandoned` принимает `who: string`: правило «`self` — сам, остальное — «перестал учиться»» не требует словаря инициатора, а payload события его даёт.
- `closeReviewTasks` проверяет «автор — ментор» и «автор — субъект» независимо (не «или»): у окна, где один человек и субъект, и ментор, закрылось бы своё дело каждой роли; в данных такого окна нет (не сверено — живые данные не читались).
- C-DEBT-112: пункт `backend/peer-review/src/review-campaign/uc/get-my-campaigns.uc.ts` удалён мной (по § 12 — комната Б): правка комментария S02 (§ 5.2) погасила признак, и `arch:check` краснел ARC-12 «долг погашен — сними glob». Два других пункта (`write-reviews.story.ts`, `peer-review.ui-module.ts`) — Б.
- `peer-review-notifications.e2e.test.ts` «ссылка ментора — кампания с одним адресатом» (вне списка А, по § 7 уходит у Б): краснел в гейте — ждал любую строку, а первой теперь приходит «📋 Новое дело» без кнопки «Окно отзывов». Ожидание — именно строки с кнопкой приглашения; тест по-прежнему уходит у Б.
- `runners/assembly/tests/open-school-app.test.ts` — список `JOBS` += `syncReviewTasks` (сборка запускает упущенные задания всех модулей; вне списка файлов брифа).
- `sync-student-tasks.job.test.ts` — прежние ожидания «3 вида» стали «4» (`processed`, вызовы `syncTasks`, список видов с пустым входом, имя теста «{processed: 3, failed: 1}»): число видов — поведение Job.
- `mentoring.e2e` «ровно одно сообщение» до правки не краснел (первый полный прогон e2e после кода домена — красным был только Л-2) — гонка «Нового дела» с тишиной 200 мс; поправлен по § 7, чтобы не мигал.
- Генератор § 5.10 не запускал: `--calls task.openTasks` отвергнут («UC в --calls должно быть в kebab-case»), а заготовка `task.open-tasks` экспортирует Def из `index.ts`, тогда как проект держит ER в `contract.ts`; ER и Job написаны по образцам `open-student-idle-task`, `close-idle-tasks`, `sync-student-tasks`.

**Проверки:**
- Гейт фазы — выше. Шаги по одному, красный → зелёный: Д-1 (`student.ar.test.ts`), Д-2 (`get-student-progress.uc.test.ts`), Д-3 (`outcome-due-task.test.ts`), П-1, П-2 (тесты ER), П-3 (`sync-student-tasks.job.test.ts`), Д-4 (`student-fate.dqs.test.ts`), Д-5, Д-6 (`review-campaign.ar.test.ts`, `review-campaign.state.test.ts`), П-5 (`create-student-campaign.er.test.ts`), П-4 (`get-my-campaigns.uc.test.ts`), Д-7 (`review-campaign-tasks.test.ts`), П-6, П-7 (тесты ER), П-9 (`review-campaign.json-repo.test.ts`, контракт репозитория — настоящий и фейк), П-8 (`sync-review-tasks.job.test.ts`). Не все «не ждёт» Д-2 были красными до кода (поля и так не было) — красным был случай «ждёт».
- `tsc --noEmit`, `bunx biome check .` — чисто; e2e `runners/bot/tests/e2e/` — 119 pass, три прогона подряд после правок e2e, плюс прогоны гейта (базовая линия § 7 до правок — 28 pass в шести файлах, код 0).
- Критерии § 8: п. 6 — `arch:check` 0; п. 9 — `git grep -n "peerReview\." -- platform backend frontend` пусто; п. 2 — П-7, П-8 (e2e Е-3…Е-5 — Б); п. 4 — П-1…П-3 (Е-1, Е-6 — Б). П. 7 — 57 строк (уход уведомлений — Б), п. 8 — 3 строки в `review-input.screen.ts`, `write-reviews.story.ts` (Б).
- Места по признаку § 2 (три поиска) повторены: в домене и `backend` осталось только чужое (анкеты, желания) — `platform/domain/src/peer-review/review-campaign/review-campaign.events.ts`, `contract.ts`, `peer-review.module.ts`, `student.events.ts`, `complete-step.uc.ts`, концепции домена — исправлены; найденное в `platform/ui`, `frontend`, `runners` — «Оставлено комнате Б».

**Мутации** (`work/works/2026-12-13-tasks-mentor/mutations.md`, три строки `18b2ef1d6`): изменённые строки (`--base 18b2ef1d6`) — 18, убито 17, выжило 1; новые файлы (`--all`: `outcome-due-task.ts`, два ER потоков, `review-campaign-tasks.ts`, два ER отзывов, Job сверки) — 40, убито 32, выжило 1, отсеяно 7; после теста лога — Job повторно: 16, убито 11, выжило 0, отсеяно 5.

| Место | Мутант | По делу или шум |
|---|---|---|
| `platform/domain/src/stream/student/student.ar.ts:558` | `>` → `>=` в `programDoneAt` | шум: равный момент даёт тот же ответ (эквивалентный мутант) |
| `backend/peer-review/src/review-campaign/job/sync-review-tasks.job.ts:89` | `opened + closed > 0` → `>= 0` | по делу: лог сверки не был закреплён — дописан тест «лог сверки» (`test.each`: изменила — строка info, без перемен — лога нет), мутант убит |

**Удалённые тесты:** файлов и тестов не удалено. Снятые проверки внутри правленых e2e:

| Что | Что защищал | Где покрыто |
|---|---|---|
| Л-2 `streams-lapse`: `openTasksOf === 0` обоих и «/tasks» → «Ничего не ждёт» у Андрея и ментора | после записи платформы дел не остаётся | дела простоя закрыты — виды открытых дел (там же: только дело отзыва у каждого); закрытие дел простоя по `abandoned` — `close-idle-tasks.er.test.ts`; текст карточки дела отзыва — З-2, З-3, Л-2 (Б) |
| Е-2 Ф4 `streams-inactivity`: заметка ухода содержит «Ничего не ждёт» | после ухода «Мои задачи» пусты | виды открытых дел (там же); карточка дела отзывов над заметкой — Б (З-3) |
| `mentoring.e2e`: `andrey.lines()` ровно одна | студенту одно сообщение на итог | «🎓 Итог по модулю» ровно одно (там же); «Новое дело» по виду — Ф2 (`new-case.ncode`) |

Помощники `openTasksOf` и `NOTHING` в `streams-lapse.e2e.test.ts` ушли вместе с последним использованием.

**Оставлено комнате Б (точно):**
1. § 5.4–5.9 целиком: вклады `outcomeDueTask`, `mentorReviewTask`, `subjectReviewsTask`, `FateEnding`; выходы экрана итога и исходы `setStudentOutcome`; сторис `writeMenteeReview`, `writeFateReviews`, перенос `reviewCampaign`/`reviewInput` в `shared/`; тексты окон по `leftBy` (`ReviewCampaignFields` += `leftBy?`); строка об отзыве в `studyOutcome`.
2. Уход трёх уведомлений (`programFinished`, `mentorInvited`, `subjectInvited`) — Def, код, представления, тесты, 9 снимков, регистрации; методы приглашений профиля. Сейчас в ветке ментору и субъекту приходят и приглашения, и «📋 Новое дело.» без строки (вклада нет) — по § 12.
3. З-*, Э-*, Н-1, Т-1, Е-1…Е-7 (`outcome-reviews.e2e.test.ts`).
4. Правка прежних e2e: `peer-review-notifications.e2e.test.ts` (тесты приглашений уходят — в т. ч. мой фикс ожидания), `peer-review-write.e2e.test.ts:64`–`:84`, `study-outcome.e2e.test.ts:83`–`:131`; в Л-2 — тексты «Нового дела» обоим и карточка ментора «студент перестал учиться», ожидание приглашения `LEFT_INVITATION` заменить.
5. Документы UI § 9 (`platform/ui/docs/tasks.md`, `peer-review.md`, `mentoring.md`, `streams.md`), C-DEBT-112 — два пункта (`write-reviews.story.ts`, `peer-review.ui-module.ts`), T-DEBT-27 — фрагмент `campaign-window.ts`.
6. Комментарии UI § 9: `set-student-outcome.story.ts:5`–`:8`, `student-outcome.scode.ts:33`–`:44`, `campaign-profiles.types.ts`.
7. Критерии § 8 п. 3, 5, 7, 8, 11 (правила UI), 12.

**Контракт для комнаты Б (факт кода):**
- `@o-scl/domain/stream/contract`: `STREAM_TASK_KINDS.outcomeDue` = `'stream.outcomeDue'`, `StreamTaskRefs.outcomeDue` — `v.object({studentId, userId, streamId})`; ключ задачи — `studentId`, исполнитель — ментор потока; `MODULE_OUTCOMES`. `GetStudentProgressUcDef` — `progress.awaitsOutcomeSince?: Timestamp` (поле есть только при `awaitsOutcome: true`).
- `@o-scl/domain/peer-review/contract`: `PEER_REVIEW_TASK_KINDS` = `{mentorReview: 'peer-review.mentorReview', subjectReviews: 'peer-review.subjectReviews'}`, `PeerReviewTaskRefs.<вид>` — `v.object({campaignId, streamId, subjectId})`; ключ задачи — `campaignId`; `mentorReview` исполняет ментор окна, `subjectReviews` — субъект. `StudentLeftBy` (`'self' | 'stopped'`), `StudentLeftBySchema`. `GetMyCampaignsUcDef`/`MyCampaignCard` — `+ moduleOutcome?: ModuleOutcome`, `leftBy?: StudentLeftBy` (у окон до выпуска полей нет; у окна «завершил» — только `moduleOutcome`, у «ушёл» — только `leftBy`). Закрытых окон `getMyCampaigns` по-прежнему не отдаёт.
- Задачи открываются реакциями без `since` (момент — открытие задачи), сверки ставят `since`: итог — поздняя отметка шага, отзывы — `createdAt` окна. Обе сверки — `runAtStart: true`: `world.restart()` (Е-5, Е-6) их прогоняет; вручную — `world.app.runJob(PeerReviewModuleDef, SyncReviewTasksJobDef)`, `runJob(StreamModuleDef, SyncStudentTasksJobDef)`.
- Закрытие: итог — `done` по `completed`, `cancelled` по `abandoned`, снятие «ждёт итога» синхронизацией — сверка `cancelled`; отзывы — `done` по отзыву (субъект — когда написано всем), `cancelled` по `reinstated` (окно «ушёл»), `expired` — сверка по окнам, истёкшим за 7 суток.
- e2e-помощник: `openTaskKinds(app, tg)`, `settledTaskKinds(app, tg, kinds)` — `runners/bot/tests/helpers/open-task-kinds.ts`.

**Все ли крайние случаи:** да по § 7 домена (Д-1…Д-7, П-1…П-9); добавлены: `leftBy` для `who: mentor` (прежние записи) — `stopped` (Д-4); `moduleOutcome` чужого словаря — отказ схемы (Д-6); `abandoned` платформой — дело итога `cancelled` (П-2); окно «ушёл» другого потока при возврате — вызова нет (П-7); ментор — из потока записи для дела итога (П-3); граница `findExpiringAfter` — `expiresAt == since` не входит (П-9); лог сверки отзывов (мутант). **Лишних тестов** нет: Def реакций, Job и описания не тестировались (TST-09); «вид проходит `TaskKind`» — по разу на вид (Д-3, Д-7).

**Сомнения:**
- Сверка отзывов читает отзывы по каждому живому окну дважды (`findByCampaignAndAuthor` ментора и субъекта) — каждый вызов читает файл отзывов целиком → альтернатива — одно чтение `findByScopes` по скоупам живых окон → выгода: одно чтение на прогон; цена: фильтр фактов в Job. Живых окон — единицы-десятки (7 суток), раз в сутки — оставил по образцу `getMyCampaigns`.
- `closeReviewTasks` на `reinstated` берёт окно «ушёл» пары без проверки, открыто ли оно: давнее окно — повтор `closeTasks` закрытых дел ничего не меняет (берёт только открытые, `backend/task/src/task/uc/close-tasks.uc.ts:33`), но вызов есть → альтернатива — проверять `!isExpired` до `closeLeftCampaign` (порядок реакций не задан) → выгода — нет лишнего вызова; цена — зависимость от порядка реакций. Оставил без проверки.

**Кандидаты:** генератор `gen er` пакета: `--calls` в форме `модуль.uc-kebab`, а бриф пишет `task.openTasks` — в образце генератора брифа (лист `gen.md` или шаблон брифа) указать kebab; и заготовка экспортирует ER из `index.ts`, проект — из `contract.ts`.

**Хвосты:** файл `runners/assembly/tests/open-school-app.test.ts` (список заданий сборки) не назван в брифе среди мест нового Job — поиск по `syncStudentTasks` в `runners/` нашёл бы; `peer-review-notifications.e2e` краснел на границе, хотя § 12 называл только три e2e — гонка «Нового дела» с ожиданием «любой строки» не была предсказана.

### Комната Б — UI и e2e

**Статус:** готово. Гейт фазы `agent-gate` — зелёный (код 0, 43.6 с; `docs:check`, `docs:links`, `docs:gen:check`, `lint`, `tslint`, `arch:check`, `gen:e2e`, `test` — ok) — последний прогон после тестов по мутациям и этой сдачи; `bun test` целиком — 6373 pass, 0 fail (610 файлов).

**Сделано (по § 5.4–5.9):**
- вклад `outcomeDueTask` (`platform/ui/src/mentoring/set-student-outcome/outcome-due-task.plug.ts`, код `frontend/mentoring/logic/src/set-student-outcome/outcome-due-task.pcode.ts`): чтения `getStudentProgress`, `getStream`, `getUsersByIds`; дела нет — `refs` не по схеме, `STUDENT_NOT_FOUND`, `ACCESS_DENIED`, `UNAUTHORIZED`, не `awaitsOutcome`, запись другого потока; прочие отказы — дефект; имя по умолчанию «Студент»; `take` — `{who: userId, since?}` (`awaitsOutcomeSince`); вариант «🏁 Поставить итог» → `studentOutcome`; регистрация — `mentoring.ui-module.ts` (`plugs`), `mentoring-codes.ts` (генератор);
- выходы экрана итога `set` / `changed` (`student-outcome.screen.ts`, данные `{name, words}`, подписи «✅ Итог поставлен: …» / «✅ Итог изменён: …», «Студент получит сообщение.»); исход `decided` сторис `setStudentOutcome` — `exits: [set, changed]`, `after` — `back`; `student-outcome.scode.ts` — `afterOutcome`: есть следующий ждущий итога — его карточка («итоги подряд» сохранены), иначе выход; комментарии UI § 9 (`set-student-outcome.story.ts`, `student-outcome.scode.ts`, `campaign-profiles.types.ts`) переписаны;
- вклады `mentorReviewTask` и `subjectReviewsTask` (`platform/ui/src/peer-review/write-mentee-review/`, `write-fate-reviews/`; код — `frontend/peer-review/logic/src/write-mentee-review/`, `write-fate-reviews/`): чтение окон `getMyCampaigns {filter: {scopeId: streamId}}`, своё живое окно по `campaignId` и роли, `done < total`; дела нет — `UNAUTHORIZED`, окна нет среди моих, роль не та, написано; прочие отказы — дефект; первая строка — `FateEnding` (`frontend/peer-review/logic/src/shared/fate-ending.ts`, снимок `moduleOutcome` / `leftBy`); у субъекта строки «кому писать» и «Новое дело» — по числу адресатов;
- сторис `writeMenteeReview` (старт — `reviewInput`, исходы `sent` / `updated`, `leads: writeReviews`) и `writeFateReviews` (старт — `reviewCampaign`, экраны окна и ввода) — написаны руками (генератор сторис требует свой экран); экраны `reviewCampaign`, `reviewInput`, их коды, тесты, `campaign-window.ts` и представления перенесены в `shared/` (NM-01), импорты — по поиску § 5.9; регистрация сторис — модуль UI и бот (`open-school-bot.ui-app.ts`);
- тексты окон по `leftBy` (§ 5.8): `ReviewCampaignFields += leftBy?` (`review-data.ts`), `review-hub.scode.ts` и `shared/review-campaign.scode.ts` кладут его из карточки, представления передают в профиль; `StreamFateProfile.hubCardText`, `listIntro` — `leftBy === 'stopped'` → «перестал учиться», иначе прежние тексты; примеры экранов `stopped` (хаб), `stopped`, `mentorStopped` (окно); читатели отзыва в `reviewInput` и `writeReviews` — «… все, кто откроет его профиль»;
- строка об отзыве в «🎓 Итог по модулю» и «🎉 Курс пройден»: поле `reviewWindowDays` уведомления `studyOutcome` (`REVIEW_WINDOW_DAYS.streamFate`), абзац после текста в представлении (§ 5.9, spec SC-12); у смены итога — нет;
- ушли уведомления `programFinished`, `mentorInvited`, `subjectInvited` — Def, коды, тесты, представления, регистрации (модули UI, `index.ts`, `*-codes.ts`, `*-chat.views.ts`, бот), 9 примеров превью и их снимки; методы профиля `subjectInvite`, `mentorInvite`, `inviteHeader` и их типы;
- e2e `runners/bot/tests/e2e/outcome-reviews.e2e.test.ts` — Е-1…Е-7; правка прежних e2e § 7: `study-outcome.e2e` (ушёл «программа пройдена — ментору»), `peer-review-notifications.e2e` (ушли «приглашения окна отзывов»), `peer-review-write.e2e` (`completeMarina` ждёт «📋 Новое дело» у обоих), Л-2 `streams-lapse` (вместо приглашения — «Новое дело» обоим и карточки дел «студент перестал учиться» / «Ты перестал учиться в потоке…»);
- документы § 9: `platform/ui/docs/tasks.md` (§ 1, § 5), `peer-review.md` (шапка, § 2, § 3, § 5, § 6), `mentoring.md` (§ 1, § 4, § 6, § 7), `streams.md` (§ 5), `learning.md`; C-DEBT-112 — два пункта (`write-reviews.story.ts`, `peer-review.ui-module.ts`) и альтернативы признака; T-DEBT-27 — фрагмент `campaign-window`; `docs/state/` — `docs:gen`.

**Отступления (с причиной):**
- `leftBy` не добавлен в данные экрана ввода: его тексты (`askPrompt`) по исходу не меняются в этой фазе, § 5.8 называет хаб и окно.
- У `subjectReviewsTask` чтения — только `getMyCampaigns` и `getStream`: дело о себе, имени не показывает.
- Е-4: уход — вызовом `dropStudent` мимо беседы, возврат — `reinstateStudent` от ментора: путь кнопок ухода закрепляют Л-* Ф5; Е-4 держит дела окна «ушёл».
- Е-5, Е-6: сверки запускаю `world.app.runJob(…)` после `world.restart()`. Контракт комнаты А «`restart` их прогоняет» неверен: `BotWorld.restart` пересобирает только процесс бота, задания не запускает (`runAtStart` — у сборки сервера).
- Е-1…Е-3, Е-6: помощник `forgetAndreyWindow` убирает из временной копии мира окно `c1a11111-…` («завершил» у Андрея, `camp-live-passed`): с ним новое окно «завершил» не открывается и дел нет. Мир `core-education` при этом непоследователен — Андрей учится, а окно «завершил» у него живое.
- `scripts/bot-only-commands.ts` (вне брифа): замыкание по реакциям не шло через вызовы UC реакций (`er.calls[].emits`), и тест ждал `peer-review.review-campaign.created` как конец цепочки; теперь цепочка «окно отзывов → дела отзывов» доходит до `task.task.opened`, ожидание и имя теста поправлены. Без этого гейт красный.
- `valibot` объявлен в `frontend/mentoring/logic/package.json` и `frontend/peer-review/logic/package.json` (ARC-14: новые коды вкладов разбирают `refs` схемой), в `bun.lock` дописан руками; `bun install --frozen-lockfile` — без изменений.
- Э-2 (`stream-fate-profile.test.ts`) проверяет смысл («перестал» / «покинул», имя, второй абзац прежний), а не дословный текст: D-OS-22 запрещает длинные кириллические литералы в `expect`, которые есть в снимке; дословно тексты держат снимки примеров `stopped`, `mentorStopped`. Ожидания e2e — константами вне `expect` по той же причине.
- `learning.md` — убрана строка «🏁 Студент прошёл программу» (вне списка § 9: уведомление ушло).
- Т-1 (`shared/campaign-window.test.ts`, 5 тестов) — характеризация, зелёный сразу.
- TDD нарушен в одном месте: передачу `leftBy` в `review-hub.scode.ts` и `review-campaign.scode.ts` написал раньше теста; красный Э-2 этих кодов показан потом временным откатом кода, затем зелёный.

**Проверки:**
- Базовая линия § 7 до правок — 28 pass (шесть файлов). Красный до кода: З-1, З-2, З-3 (вкладов нет), Э-1 (выхода нет — прежний переход на карточку), Э-2 профиля, Н-1, FateEnding — красные, затем зелёные; Т-1 — характеризация; Е-* — по фактам прогона.
- `bun test runners/bot/tests/e2e/outcome-reviews.e2e.test.ts` — 7 pass, три прогона подряд; правленые e2e (`streams-lapse`, `peer-review-write`, `peer-review-notifications`, `study-outcome`, `mentoring`, `streams-inactivity`) — 25 pass (ушли 3 теста); `bun test frontend platform/ui` — 1924 pass.
- Критерии § 8: п. 3 — Е-1, Е-2 и файлы выше; п. 5 — Н-1, Е-1; п. 7 — 0 строк (было 57), и с `--untracked`; п. 8 — пусто; «покинул обучение» в `stream-fate-profile.ts` — только в ветках не `stopped`; п. 9 — одна строка: комментарий теста комнаты А `platform/domain/src/peer-review/review-campaign/review-campaign-tasks.test.ts:11` («`peer-review.`, не `peerReview.`») — не вид, а пояснение; п. 10 — `docs:check`, `bunx dmg-core docs --check` (180 документов), `docs:gen:check` — ok; п. 11 — `arch:check` 0; п. 12 — C-DEBT-112 без трёх пунктов (третий — комната А), T-DEBT-27 без фрагмента.
- Поиски § 2 повторены: в UI, `frontend`, `runners` — пусто; осталось в домене `platform/domain/src/stream/stream/uc/list-stream-mentors.uc.ts:9` (JSDoc получателей — «прошёл программу») — домен, не трогал; `docs/roadmap/metrics/peer-review-system.md` и строка `docs/roadmap/index.md` — описание прошлого, оставлены.
- Снимок превью: `-u` переставил весь файл — diff собран от файла `HEAD` скриптом (свои записи заменены, новые дописаны в конец): 6 изменённых (`studyOutcome` — строка об отзыве), 9 удалённых (три уведомления), 3 новых (`reviewHub` `stopped`, `reviewCampaign` `stopped`, `mentorStopped`); перестановок нет.

**Мутации** (`work/works/2026-12-13-tasks-mentor/mutations.md`, пять строк `661ca8395`): изменённые строки кода UI (`student-outcome.scode`, `study-outcome.ncode`, `stream-fate-profile`, `review-hub.scode`, `bot-only-commands`) — 16, убито 15, выжил 1; после теста — `stream-fate-profile` повторно 12, убито 12; представления с тестами превью — 2, убито 2; новые и перенесённые коды (`--all`: три `*.pcode`, `fate-ending`, `review-hub.scode`, `shared/review-campaign.scode`) — 109, убито 103, выжило 3, отсеяно 3; после теста — `subject-reviews-task.pcode` повторно 18, убито 18.

| Место | Мутант | По делу или шум |
|---|---|---|
| `frontend/peer-review/chat/src/shared/stream-fate-profile.ts:58` | текст «завершил» ментору → `''` | по делу: Э-2 сравнивал тексты «завершил» при двух снимках, пустые равны; дописано — тексты с именем и без слов ухода, убит |
| `frontend/peer-review/logic/src/write-fate-reviews/subject-reviews-task.pcode.ts:59` | текст дефекта → `''` | по делу: «прочий отказ чтения окон — дефект» у З-3 не было (у З-2 есть); дописан случай `test.each`, убит |
| `frontend/peer-review/logic/src/shared/review-campaign.scode.ts:85` | `length > 0` → `>= 0` | шум: прежний код (перенос), пустой список имён даёт тот же ответ |
| `frontend/peer-review/logic/src/shared/review-campaign.scode.ts:26` | `'Адресат'` → `''` | пробел прежнего кода (перенос, не правка фазы): имя адресата без профиля в данных не закреплено — хвост |

**Удалённые тесты:**

| Что | Что защищал | Где покрыто |
|---|---|---|
| `frontend/streams/logic/src/manage-stream/program-finished.ncode.test.ts` (3) | имя студента и поток в уведомлении ментору; без профиля — уходит; ссылка — прогресс студента | уведомление ушло; имя, поток, «Студент» — З-1; переход на итог — З-1, Е-1; лежащая ссылка — Е-7 |
| `frontend/peer-review/logic/src/write-reviews/mentor-invited.ncode.test.ts` (4) | исход, имя подопечного, поток; ссылка — окно | уведомление ушло; исход (`FateEnding`), имя, поток — З-2, `fate-ending.test.ts`; переход на ввод — З-2, Е-2; лежащая ссылка — Е-7 |
| `frontend/peer-review/logic/src/write-reviews/subject-invited.ncode.test.ts` (3) | исход и поток; ссылка — окно | уведомление ушло; исход и поток — З-3; переход в окно — З-3, Е-3 |
| превью: `describe('уведомления отзывов — тексты')` (3) и 9 примеров трёх уведомлений | «завершил и прошёл / не прошёл» одним текстом в приглашениях | приглашений нет; то же правило для дел — `fate-ending.test.ts`, для окна — Э-2 («завершил» не зависит от снимка) |
| `peer-review-notifications.e2e`: `describe('приглашения окна отзывов')` (2) | вход в окно по ссылке приглашения: субъекту «О ком расскажешь?», три адресата; ментору один адресат | Е-3 (дело → окно, «Написано: 0 из 3», `CAMPAIGN_ASK`), Е-2 (дело → ввод подопечному) |
| `study-outcome.e2e`: `describe('программа пройдена — ментору')` (1) | ссылка сообщения открывает прогресс студента | Е-1 (дело → итог), Е-7 (лежащая ссылка → прогресс) |

Перенесённые в `shared/` тесты `review-campaign.scode`, `review-input.scode` не удалены (git видит их удалёнными до индекса — это перенос `mv`).

**Все ли крайние случаи:** по § 7 — да; добавлены: З-1 — запись другого потока → дела нет; З-2 — отказ чтения профилей → «Студент», показ есть; З-3 — прочий отказ чтения окон → дефект (мутант); Э-1 — `changed` и имя по умолчанию «Студент» в выходе; Е-5 — факт лежащей кнопки. **Лишних тестов** нет: Def вкладов и сторис не тестировались (TST-09).

**Сомнения:**
- Е-5, факт: «✍️ Написать отзыв» на лежащей карточке после закрытия окна отвечает «Эта кнопка устарела. Наберите /start — откроется главное меню.», новых сообщений и записи нет (замечание tech-lead § 13 сверено). Обращение на «вы» — текст платформы `dmg-ui`, не продукта.
- Домен: `list-stream-mentors.uc.ts:9` всё ещё называет получателем «прошёл программу» — уведомления больше нет; правка JSDoc — комнате А или следующей фазе.
- Мир `core-education`: у учащегося Андрея живое окно «завершил» (`c1a11111-…`, `camp-live-passed`) — e2e обходят его копией; поправить фикстуру — отдельная правка мира, задевает другие тесты.
- Контракт комнаты А о `restart` и сверках (выше) — если сборка сервера и правда запускает `runAtStart`, то в e2e это видно только через `runJob`; Е-6 держит «тихо» именно так.

**Кандидаты:** `BotWorld.restart({jobs: true})` или помощник «перезапуск со сверками» в тест-ките бота — Е-5, Е-6 и будущие сверки; заявка `dmg-ui` — генератор сторис без своего экрана (старт — экран другой сторис из `shared/`).

**Хвосты:** имя адресата без профиля (`'Адресат'`) в `shared/review-campaign.scode.ts` не закреплено тестом (прежний код); `scripts/bot-only-commands.ts` не был назван в брифе среди мест цепочки реакций — поиск по `ReviewCampaignEvents.created` в `scripts/` нашёл бы.
