# Бриф Ф2. «Новое дело» и заявка в идущий поток

> Стадия — проектирование, бриф фазы (`node_modules/dmg-core/docs/product/processes/stages/design.md`, «Бриф фазы»). Вход — [plan.md](../plan.md) (Ф2; § 1 расхождение 8; § 3 «Модуль задач», «Потоки — виды», «UI», «Контракты между слоями»; § 6 строка «▶️ К задаче»; § 8), [spec.md](../spec.md) (SC-1 без анкеты, SC-10, SC-13 строка «старые сообщения», К-1, К-9, К-11, К-13, § 4 «Лента событий», раздел 6). Образец — Ф1: [1-tasks-service.md](./1-tasks-service.md), [reviews/f1-review.md](../reviews/f1-review.md). Формат — штурм одной комнатой, шляпы по очереди: tech-lead домена и прикладного слоя и tech-lead UI (шаги 1–3), test-designer обоих слоёв (шаг 4), architect (первое событие модуля задач, контракт «задачи → уведомление»), security-auditor (параметры адреса «▶️ К задаче»), data-keeper (уходящие уведомления, лежащие снимки). Сверено на `678232b34` (ветка `tasks-mentor`), `dmg-core` `0.24.1`, `dmg-ui` `0.43.0` (`node_modules/*/package.json`). Живые данные не читались. Спайка нет: неизвестные ниже снимаются тестами фазы, а не прогоном до кода (§ 13, «Риски»).

## 1. Цель и режим

**Цель.** Ментор видит заявку в идущий поток делом в «Моих задачах» и решает её на карточке: «✅ Принять» с подтверждением, «❌ Отклонить» с обязательной причиной до 500 знаков. О любом новом деле, открытом по событию, исполнитель получает одно сообщение «📋 Новое дело: …» со ссылкой «▶️ К задаче»; сверка и начатая анкета — без сообщения. Уходят уведомления «Заявка в поток» (с действием «✅ Принять»), «Заявка в группу студентов» организаторам и «Участник без основания» — их заменяет «Новое дело».

**Режим** — новое поведение. Сохраняется (К-13): экраны решения заявки в поток и в группу, сообщения подавшему, напоминание организаторам о заявке, ждущей 3 дня, карточки Ф1 с их решениями (§ 6).

**Истории:** Алексей US-1, US-2; Ержан US-1, US-4, US-7. **К-1** (без анкеты — её делает Ф3), **К-9**, **К-11**, **К-13** (plan.md, Ф2).

## 2. Границы

**Узлы** (страницы состояния, `docs/state/`):

- домен задач — `docs/state/open-school/task/index.md`: агрегат `task`, UC `openTasks`, `syncTasks`, `listMyTasks`; новое событие `task.task.opened`;
- домен потоков — `docs/state/open-school/stream/index.md`: агрегат `student` (события `requested`, `requestApproved`, `requestDeclined`), UC `listEnrollmentRequests`, `approveEnrollmentRequest`, `declineEnrollmentRequest` (без изменений); новые ER `openEnrollmentRequestTask`, `closeEnrollmentRequestTask`, Job `syncStudentTasks`;
- домен анкет — ER `openQuestionnaireTask` (вход `openTasks` + `quiet`);
- UI `tasks` — `docs/state/openSchoolUi/tasks/index.md`: экран `myTasks` (параметры `kind`, `key`), новое уведомление `newCase` (хозяин места `taskKind`);
- UI `streams` — `docs/state/openSchoolUi/streams/index.md`: новый вклад `enrollmentRequestTask`; тексты `notice` у `groupJoinTask`, `groupOutsiderTask`; уходят уведомления `enrollmentRequested`, `groupJoinRequest`, `studentGroupOutsider`.

**Файлы.**

| Что | Где |
|---|---|
| событие задач | новый `platform/domain/src/task/task/task.events.ts`; `task.ar.ts` (`events`, `create`), `task.types.ts` (`OpenTask`), `task-opening.types.ts`, `task-opening.dcs.ts`, `task-sync.dcs.ts`, `uc/open-tasks.uc.ts`, `uc/list-my-tasks.uc.ts`, `my-tasks.dqs.ts`, `contract.ts`, `index.ts` |
| прикладной слой задач | `backend/task/src/task/uc/open-tasks.uc.ts` (без правки логики — DCS), `list-my-tasks.uc.ts` |
| вид потоков | `platform/domain/src/stream/stream-tasks.const.ts`; новые `platform/domain/src/stream/enrollment-request-task.ts`, `stream-tasks.types.ts`; ER `platform/domain/src/stream/student/er/open-enrollment-request-task.er.ts`, `close-enrollment-request-task.er.ts`; Job `platform/domain/src/stream/student/job/sync-student-tasks.job.ts`; `stream.module.ts`, `index.ts` |
| прикладной слой потоков | новые `backend/stream/src/student/er/open-enrollment-request-task.er.ts`, `close-enrollment-request-task.er.ts`, `backend/stream/src/student/job/sync-student-tasks.job.ts` (+ тесты); `backend/stream/src/student/student.repo.ts`, `student.repo.fake.ts`, `backend/stream/src/infra/student.json-repo.ts` (`findRequested`); `backend/stream/src/stream.module.ts` |
| анкета тихо | `backend/questionnaire/src/questionnaire/er/open-questionnaire-task.er.ts` (+ тест) |
| уведомление «Новое дело» | новые `platform/ui/src/tasks/view-my-tasks/new-case.notification.ts`, `frontend/tasks/logic/src/view-my-tasks/new-case.ncode.ts` (+ тест), `frontend/tasks/chat/src/view-my-tasks/new-case.view.ts`; `platform/ui/src/tasks/tasks.ui-module.ts`, `frontend/tasks/logic/src/tasks-codes.ts`, `frontend/tasks/chat/src/tasks-chat.views.ts` |
| экран «Мои задачи» | `platform/ui/src/tasks/view-my-tasks/my-tasks.screen.ts` (параметры, пример `long`), `frontend/tasks/logic/src/view-my-tasks/my-tasks.scode.ts` (+ тест), тест-киты `tasks-world.test-kit.ts`, `tasks-test-set.test-kit.ts` |
| вклад заявки в поток | новые `platform/ui/src/streams/decide-enrollment-request/enrollment-request-task.plug.ts`, `frontend/streams/logic/src/decide-enrollment-request/enrollment-request-task.pcode.ts` (+ тест); `platform/ui/src/streams/shared/enrollment-request-data.ts` (общие тексты подтверждения), `enrollment-request.screen.ts` (берёт их оттуда); `streams.ui-module.ts`, `frontend/streams/logic/src/streams-codes.ts` |
| `notice` и переход вкладов Ф1 | `platform/ui/src/streams/decide-group-join/group-join-task.plug.ts`, `platform/ui/src/streams/review-outsiders/group-outsider-task.plug.ts`, `frontend/streams/logic/src/review-outsiders/group-outsider-task.pcode.ts` (+ тесты) |
| уходят | § 3, «Уходит» — файлы по списку |
| вход описания | `platform/ui/src/index.ts` |
| оболочка | `runners/bot/src/ui/open-school-bot.ui-app.ts` (`notifications`), `runners/bot/src/ui/open-school-bot.preview.test.ts` (+ `.snap`); e2e — § 7 |
| живой прогон релиза | `docs/guides/testing/live-run/stream-late-enrollment.case.js` |

**Вне фазы:** анкета на карточке заявки — строка «📝 Анкета курса заполнена» и кнопка «📝 Анкета» (Ф3); виды простоя, итога, отзывов (Ф4–Ф6); напоминания о висящем деле (Т4); экраны `enrollmentRequest`, `enrollmentRequests`, `groupRequest` — поведение не меняется (К-13); UC решений и их правила — без изменений; запись задачи (`TaskState`) — без новых полей (§ 10); счётчик меню (`listMyTasks.total` без входа, `frontend/home/logic/src/open-menu/home-menu.scode.ts:71`) — не меняется.

**Поиск по признаку** (описанное поведение: «о деле сообщает владелец», «у задач событий нет», «действие „Принять“ в уведомлении», «вход в решения организатора — только ссылкой уведомления»), на `678232b34`:

```bash
git grep -n -i -E "Заявка в поток|enrollmentRequested|«✅ Принять»|действи[ея] уведомлени|Участник без основания»|Заявка в группу студентов»|Новое дело|новом деле|событий (и ошибок )?нет|Событий и ошибок нет|тихо|task\.opened|дело открыто" -- docs platform/ui/docs platform/domain/docs ':!docs/state' ':!docs/roadmap/archive'
git grep -n -i -E "только ссылкой уведомлени|ссылк[аио]й? уведомлени|по ссылке уведомлени|вход только из уведомлени|уведомлени[ея] со ссылкой|есть дело|о новом деле" -- docs platform/ui/docs platform/domain/docs ':!docs/state' ':!docs/roadmap/archive' ':!docs/research'
git grep -n -i -E "ссылк[аеуио]й? уведомлени|по ссылке уведомлени|Потребитель — уведомление ментору|Заявка в поток»|«Заявка в группу студентов»|«Участник без основания»|Событий и ошибок нет" -- platform/ui/src platform/domain/src frontend backend runners/bot/src ':!*.snap' ':!*.test.ts'
git grep -n -E "EnrollmentRequestedNotification|enrollmentRequested\b|GroupJoinRequestNotification(Def|Code)?\b|StudentGroupOutsiderNotification|EnrollmentRequestedView|GroupJoinRequestView\b|StudentGroupOutsiderView" -- platform frontend runners backend ':!*.snap'
git grep -n -E "Заявка в поток|Заявка в группу студентов|участник без основания|REQUEST_LINK|OUTSIDERS_LINK" -- runners/bot/tests docs/guides/testing/live-run
```

Найдено (вне файлов, которые уходят целиком):

- решения: D-OS-8 — `docs/decisions.md:253` («уведомление „есть дело“ — ссылка на задачу»; действия уведомлений — DISC-OS-58 п. 2, § 9); D-OS-19 — `docs/decisions.md:399` (контракт вида — без «громко/тихо» и события);
- обсуждение DISC-OS-58 п. 2 — `docs/roadmap/discussion.md:315` (ссылка на `enrollment-requested.notification.ts:51`);
- концепция домена задач — `platform/domain/docs/task.md:11` (виды — только организатора и анкеты), § 3 (открыть/закрыть — без события), § 7 (`:50` «событий у модуля нет — заводятся с первым потребителем»);
- концепция UI задач — `platform/ui/docs/tasks.md:11` («Уведомления остаются как были»), § 2 (вход — без «▶️ К задаче»), § 5 `:37` («Кто что приносит» — без заявки в поток);
- концепция UI потоков — `platform/ui/docs/streams.md:34` (`decideEnrollmentRequest`: «и ссылка уведомления»), `:36` («вход только из уведомления» — `decideGroupJoin`, `reviewOutsiders`), `:44` («открываются только ссылкой уведомления»), `:54` («Решения ментора в „Мои задачи“ пока не попадают»);
- концепция домена потоков — `platform/domain/docs/stream.md` § 6 — о заявке в поток уведомления не названо, правки нет (проверено чтением § 6);
- школа — `platform/domain/docs/school.md:79` («Организаторы получают уведомление со ссылкой на экран заявки»), `:81` («организаторам приходит уведомление со ссылкой на экран „Участники без основания“»);
- концепция системы задач — `docs/roadmap/tasks-system.md:40`–`:41` («Сейчас уведомление о деле шлёт владелец…; общее „есть дело — /tasks“ от модуля задач — Т4»), `:56`;
- голос — `docs/product/about/voice.md:35` («Ещё нет в боте: … уведомления „Новое дело“»), `:61`–`:64` (образец — верен, правки нет);
- UI ментора — `platform/ui/docs/mentoring.md:50` (заявка в поток «переходят делами — Т3»);
- UI учёбы — `platform/ui/docs/learning.md:39` («исключения для занятия в нём не записано — не решено (DISC-OS-58)»);
- комментарии кода: `platform/domain/src/task/task/task.ar.ts:36` («Событий и ошибок нет»), `platform/domain/src/task/task.module.ts` (JSDoc паспорта), `platform/domain/src/stream/student/student.events.ts:25` (`requested`: «Потребитель — уведомление ментору»), `platform/ui/src/streams/decide-enrollment-request/decide-enrollment-request.story.ts:10` («или по ссылке уведомления»), `platform/ui/src/streams/decide-group-join/decide-group-join.story.ts:7`, `platform/ui/src/streams/review-outsiders/review-outsiders.story.ts:6` (вход — ссылка уведомления);
- e2e на уходящие уведомления: `runners/bot/tests/e2e/streams-enroll.e2e.test.ts:39`–`:41`, тесты `:440`, `:474`; `runners/bot/tests/e2e/profile.e2e.test.ts:216`–`:244`; `runners/bot/tests/e2e/streams-group.e2e.test.ts:84`–`:86` (константы), тесты `:331`, `:386`, `:424`, `:461`, `:572`, `:665`, `:765`; живой прогон — `docs/guides/testing/live-run/stream-late-enrollment.case.js:17`, `:24`.

## 3. Было → станет

| Где | Было | Станет |
|---|---|---|
| событие задач | событий нет (`platform/domain/src/task/task/task.ar.ts:30`) | `task.task.opened {kind, key, refs, executorId}` — от `TaskAr.create` новой задачи, если открытие не тихое (§ 5.1) |
| `openTasks` | новая задача или обновление `refs`, без события | то же; новая задача — событие, если во входе нет `quiet: true`; повтор и обновление `refs` — без события |
| `syncTasks` | открывает недостающие | открывает всегда тихо |
| дело анкеты | открывает реакция на `started` (`backend/questionnaire/src/questionnaire/er/open-questionnaire-task.er.ts:41`) | то же, с `quiet: true`: дело о собственном действии (решает владелец) |
| дела организатора | открывают реакции на `joinRequested`, `outsiderJoined`; организаторам — свои уведомления `groupJoinRequest`, `studentGroupOutsider` | реакции те же (громко); вместо своих уведомлений — «📋 Новое дело» каждому организатору |
| заявка в поток | ментору — «📨 Заявка в поток «…»: имя» с действием «✅ Принять» и ссылкой на экран заявки (`platform/ui/src/streams/decide-enrollment-request/enrollment-requested.notification.ts:36`–`:61`); дела нет | дело `stream.enrollmentRequest` ментору потока: ER «открыть» на `requested`, «закрыть» на `requestApproved`/`requestDeclined`, сверка `syncStudentTasks`; карточка — вклад `enrollmentRequestTask`; о деле — «📋 Новое дело» |
| «Мои задачи» по ссылке | адрес `myTasks {page?}` | `myTasks {page?, kind?, key?}`: открытая задача вызывающего с этим видом и ключом — её карточка; нет — как без ключа (§ 5.3) |
| `listMyTasks` | вход `{page?}` | `{page?, task?: {kind, key}}`: страница этой задачи среди своих открытых; нет — `page` |
| «Участники без основания» | вход — только ссылка уведомления `studentGroupOutsider` (`platform/ui/docs/streams.md:36`) | вход — вариант-переход «📋 Весь список» на карточке участника (§ 5.6; иначе экран недостижим — UI-07) |
| старое сообщение «Заявка в поток» | «✅ Принять» принимает | «Эта кнопка устарела» (бот: «Кнопка устарела.»), заявка не тронута (§ 10) |

**Уходит** (Def, код, представление, регистрации, тесты, снимки): `EnrollmentRequestedNotificationDef` — `platform/ui/src/streams/decide-enrollment-request/enrollment-requested.notification.ts`, `frontend/streams/logic/src/decide-enrollment-request/enrollment-requested.ncode.ts` (+ `.test.ts`), `frontend/streams/chat/src/decide-enrollment-request/enrollment-requested.view.ts`; `GroupJoinRequestNotificationDef` — `platform/ui/src/streams/student-group/group-join-request.notification.ts`, `frontend/streams/logic/src/student-group/group-join-request.ncode.ts` (+ `.test.ts`), `frontend/streams/chat/src/student-group/group-join-request.view.ts`; `StudentGroupOutsiderNotificationDef` — `platform/ui/src/streams/student-group/student-group-outsider.notification.ts`, `frontend/streams/logic/src/student-group/student-group-outsider.ncode.ts` (+ `.test.ts`), `frontend/streams/chat/src/student-group/student-group-outsider.view.ts`. Строки: `platform/ui/src/streams/streams.ui-module.ts:110`, `:113`, `:129` (и импорты `:13`, `:49`, `:51`); `platform/ui/src/index.ts:123`, `:166`, `:168`; `frontend/streams/logic/src/streams-codes.ts:7`, `:14`, `:42`, `:141`–`:145`, `:211`–`:215`, `:309`–`:313`; `frontend/streams/chat/src/streams-chat.views.ts:11`, `:39`, `:41`, `:64`, `:72`, `:88`; `runners/bot/src/ui/open-school-bot.ui-app.ts:15`, `:22`, `:50`, `:125`, `:128`, `:136`; `runners/bot/src/ui/open-school-bot.preview.test.ts:13`, `:20`, `:79`, `:492`–`:503`, `:526`–`:529` (14 примеров) и их снимки.

**Остаётся** (сверено): напоминание организаторам о заявке, ждущей 3 дня, — `groupJoinRequestLingeringReminder` (`platform/ui/src/streams/student-group/group-join-request-lingering-reminder.notification.ts:23`, ссылка на `groupRequest`; spec раздел 6); подавшему в группу — `groupJoinRequestReceived` и `groupJoinRequestLingered` (`platform/ui/src/streams/decide-group-join/`, получатель — `from: 'payload', fields: ['userId']`); подавшему в поток — `enrollmentApproved`, `enrollmentDeclined`; ментору о зачислении в набор — `studentEnrolled` (не дело). Файл `group-join-request.notification` — **организаторам** (`recipients` — `ListSchoolOrganizersUcDef`, `group-join-request.notification.ts:27`–`:32`), не студенту: уходит. Общие части остаются: `GroupPerson` (`group-outsiders.view.ts:36`, `group-join-request-lingering-reminder.view.ts:15`), `GROUP_APPLICANT_EXAMPLES` (напоминание, `:37`), `StreamStudentCard` (4 уведомления), `ENROLLMENT_REQUEST_EXAMPLE` (экран заявки).

## 4. Что уже есть

- **Фасад задач** — `openTasks`, `closeTasks`, `syncTasks`, `listMyTasks` (`platform/domain/src/task/task/uc/`); одно правило открытия на реакцию и сверку — `TaskOpeningDcs` (`platform/domain/src/task/task-opening.dcs.ts`), сверка зовёт его же (`task-sync.dcs.ts:54`). Событие встаёт в одно место — `TaskAr.create` (`task.ar.ts:44`), «тихо» — флаг, который DCS передаёт в `create`.
- **Событие от агрегата** — образец `dmg-core`: `create` строит событие и отдаёт его конструктору (`node_modules/dmg-core/src/testing/example/platform/domain/todo/task/task.ar.ts:56`–`:68`), UC объявляет `emits` (`…/todo/task/uc/create-task.uc.ts:23`); MAN-06, MAN-08 (`node_modules/dmg-core/docs/guides/aggregate.md:71`, `node_modules/dmg-core/docs/guides/events.md` § 4).
- **Конверт дела одним правилом** — `QuestionnaireCompleteTask` (`platform/domain/src/questionnaire/questionnaire-complete-task.ts:15`), его зовут ER и сверка (`backend/questionnaire/src/questionnaire/er/open-questionnaire-task.er.ts:45`, `backend/questionnaire/src/questionnaire/job/sync-questionnaire-tasks.job.ts:59`).
- **ER и сверка владельца** — образцы `OpenJoinRequestTasksEr`, `CloseJoinRequestTasksEr`, `SyncOrganizerTasksJob` (`backend/stream/src/group-participant/er/open-join-request-tasks.er.ts`, `close-join-request-tasks.er.ts`, `backend/stream/src/group-participant/job/sync-organizer-tasks.job.ts`) и их тесты.
- **Решения заявки** — `approveEnrollmentRequest`, `declineEnrollmentRequest` (`platform/domain/src/stream/student/uc/approve-enrollment-request.uc.ts:17`, `decline-enrollment-request.uc.ts:35`): политика `canDecideRequest` — только ментор потока (`student.policy.ts:78`), причина — `DeclineReasonVo` (обрезка краёв, не пустая, до 500, `decline-enrollment-request.uc.ts:16`–`:28`); отказы `REQUEST_NOT_PENDING`, `NOT_FOUND`, `ENROLLMENT_CLOSED`, `NO_STEPS`, `StreamErrors.NOT_FOUND`.
- **Чтение заявок для ментора** — `listEnrollmentRequests {streamId}` → `{studentId, userId, requestedAt}[]`, политика `canDecideRequests` (`platform/domain/src/stream/student/uc/list-enrollment-requests.uc.ts:12`–`:36`); его же читает экран заявки (`platform/ui/src/streams/decide-enrollment-request/enrollment-request.screen.ts:48`; «нет в списке — решена», `:33`). Название потока — `getStream` (`allowAll`, `platform/domain/src/stream/stream/uc/get-stream.uc.ts:22`), имя — `getUsersByIds`.
- **Тексты экрана заявки** — подтверждение «Принять заявку?» (`enrollment-request.screen.ts:58`–`:62`), подсказки решений (`:55`, `:68`); «Студент» при отсутствии профиля (`frontend/streams/logic/src/decide-enrollment-request/enrollment-requests.scode.ts:28`).
- **Сервисный модуль `dmg-ui`** — место на уведомлении: `NotificationSpec.sockets`, `NotificationLoadContext.plugs`, `notice ?? title ?? «Новое дело»` (`node_modules/dmg-ui/docs/guides/service-module.md:86`–`:100`); показ вклада на уведомлении — `PlugUnit.notice` без вариантов и без контекста личности (`node_modules/dmg-ui/packages/core/src/runtime/plug-unit.ts:147`), вызов — `UiNotifier.loaded` (`node_modules/dmg-ui/packages/core/src/server/ui-notifier.ts:315`–`:329`); тест кода уведомления — `ReadStub.answerShow` (`node_modules/dmg-ui/packages/core/testing/read-stub.ts:66`); ссылка со своей подписью — `NotificationScreenLinkSpec` (`node_modules/dmg-ui/packages/core/src/manifest/notification-def.types.ts`, «Ссылка уведомления на экран со своей подписью»).
- **Ф1** — место `taskKind` с `notice` (`platform/ui/src/tasks/shared/task-kind.socket.ts`), сервис «Моих задач» (`frontend/tasks/logic/src/view-my-tasks/my-tasks.scode.ts`), вклады-образцы, кит `TaskCaseHost` (`frontend/app/src/task-case-host.test-kit.ts`), ряд решений первым (`frontend/tasks/chat/src/view-my-tasks/my-tasks.view.ts`, R1 ревью Ф1).
- **Чего не создаём заново:** второго правила открытия (DCS один); своего «новое дело» у видов; второго текста подтверждения «Принять» — общий с экраном заявки; второго чтения заявки — то же, что у экрана; своего «нет имени» — «Студент», как у списка заявок.
- **Долг по узлам** (`git grep -n -E "task|Мои задачи|enrollment|заявк" -- docs/roadmap/debt`): C-DEBT-91 — триггер ближе (новый вид), хранение не меняем, строка — в проверке выпуска (plan.md § 5); D-DEBT по `myTasks` после Ф1 нет (D-DEBT-46 снят). DISC-OS-58 п. 2 закрывается этой фазой (§ 9).

## 5. Контракты

### 5.1. Событие задач — `platform/domain/src/task/task/task.events.ts`

```
TaskEvents = EventDef.define('task.task', {
  opened: {
    label: 'Дело открыто исполнителю',
    description: 'Исполнителю открыта новая задача по делу владельца: не повтор, не обновление refs, не сверка и не дело о собственном действии. Потребитель — уведомление «Новое дело» UI-модуля tasks.',
    payload: v.object({ kind: TaskKind, key: F.string('Ключ дела у владельца'), refs: TaskRefs, executorId: F.uuid('исполнителя') }),
  },
})
```

- Имя — `task.task.opened` (MAN-08: `<модуль>.<агрегат>.<событие>`); в плане — `task.opened` как краткое.
- **Публикует агрегат**, не UC: `TaskArDef.events: { opened: TaskEvents.opened }`; `TaskAr.create(input, at)` строит событие, если `input.announce` (`OpenTask` += `announce: boolean`, обязательное — без умолчания «громко»). Почему агрегат: событие — факт появления задачи; в UC его пришлось бы собирать руками после DCS («Событие, собранное вручную после перехода» — ловушка, `node_modules/dmg-core/docs/guides/events.md` § 5).
- **«Впервые»** — новая задача у исполнителя: открытой задачи этого вида и ключа у него нет. Обновление `refs` и повтор — `refresh` (`task.ar.ts`, метод `refresh`), без события. Повтор исполнителя во входе — одна задача (`new Set`, `task-opening.dcs.ts:31`) — одно событие. Задача по тому же делу, открытая после закрытия прежней, — новая задача, событие есть (новое дело для человека).
- `TaskOpeningRequest` += `quiet?: boolean`; `TaskOpeningDcs.apply` передаёт `announce: !request.quiet`. `TaskSyncDcs` зовёт `opening.apply({ ...item, kind, quiet: true }, …)` (`task-sync.dcs.ts:54`).
- `OpenTasksUcDef.input` += `quiet: v.optional(F.boolean('Тихо: без события «дело открыто» — дело о собственном действии исполнителя'))`; `emits: [TaskEvents.opened]`. `SyncTasksUcDef` — `emits` нет.
- **Кто решает «тихо»** — владелец дела во входе своей реакции: анкета — `quiet: true` (`OpenQuestionnaireTaskEr`); организатор и заявка в поток — без флага. Модуль задач правила «о своём действии» не знает.
- `contract.ts` += `TaskEvents` (кто: UI-модуль `tasks` — уведомление «Новое дело»), `TaskKind` (кто: экран `myTasks` — параметр адреса).
- JSDoc `TaskAr` (`task.ar.ts:36`) и паспорта модуля — без «событий нет».

### 5.2. `listMyTasks` — задача по виду и ключу

- `ListMyTasksUcDef.input` += `task: v.optional(v.object({ kind: TaskKind, key: TaskState.entries.key }), 'Дело, на котором открыть список')`.
- `MyTasksDqs.pageOf(kind, key): number | undefined` — номер открытой задачи с `isFor(kind, key)` в порядке «давние первыми»; нет — `undefined`.
- UC: `task` дан и найден — эта страница; иначе — `page ?? 0`. Выход не меняется. Ищется только среди задач вызывающего (`findOpenByExecutor(subject)`, `backend/task/src/task/uc/list-my-tasks.uc.ts:40`): чужой ключ неотличим от несуществующего.

### 5.3. Экран `myTasks` — параметры «▶️ К задаче»

- `params: v.strictObject({ page?, kind: v.optional(TaskKind), key: v.optional(v.pipe(v.string(), v.maxLength(100), v.description('Ключ дела у владельца'))) })` (UI-19 — строгая схема).
- Код: `kind` и `key` оба есть — первое чтение `listMyTasks({ task: { kind, key }, page })`; один из двух — как без них. Дальше — прежний обход «дела нет» (`my-tasks.scode.ts:122`–`:160`): задача найдена, а вклад ответил «дела нет» — на её месте соседняя.
- `prev`/`next` ведут на `{page}` — ключ из адреса уходит (`my-tasks.scode.ts:55`, `:56`).
- **Закрытый или чужой ключ** — «Мои задачи» с первой карточки (или «Ничего не ждёт»), **без отдельной строки** «этого дела уже нет». Почему: после решения на карточке ядро перечитывает экран на том же адресе с теми же параметрами (`node_modules/dmg-ui/packages/core/src/runtime/screen-unit.ts:488`), а реакция владельца закрывает задачу вперегонки — шина не ждёт обработчиков (`node_modules/dmg-core/src/app/events/in-proc-event-bus.ts:22`–`:27`). Строка «дела уже нет» приходила бы и после своего же решения рядом с заметкой итога «✅ Заявка принята…» — не всегда, а по гонке. Цена — § 13, «Решено без человека».
- После решения на карточке, открытой по ссылке: задача ещё открыта — соседняя карточка; уже закрыта — первая. Счёт верен в обоих случаях.
- Пример `long` (`my-tasks.screen.ts:304`): «что случилось» — не короче худшего вклада: заявка в поток с `LONG_STUDENT_NAME` и `LONG_STREAM_TITLE` — 205 знаков против нынешних 151 (подсчёт `bun -e` на `678232b34`). Литерал нейтральный, имена потоков не импортируются (критерий 5 Ф1).

### 5.4. Уведомление «Новое дело» — `platform/ui/src/tasks/view-my-tasks/new-case.notification.ts`

```
NewCaseNotificationDef = NotificationDef.define({
  name: 'newCase', label: '📋 Новое дело',
  description: 'Исполнителю — одно сообщение о деле, открытом по событию: строка вида дела и ссылка «▶️ К задаче» на это дело в «Моих задачах». Сверка и дело о собственном действии сообщения не дают.',
  event: TaskEvents.opened,
  recipients: { from: 'payload', fields: ['executorId'] },
  reads: [],
  data: v.object({
    line: v.optional(строка 'Что за дело: notice вклада, без него — title; вклада или дела нет — поля нет'),
    case: v.optional(PlugShow.schema(TaskKindSocketDef)),
  }),
  sockets: [{ socket: TaskKindSocketDef, at: 'case' }],
  links: () => [{ screen: MyTasksScreenDef, label: '▶️ К задаче' }],
  examples: { notice, titleOnly, noCase, long, markdown },   // условный вклад литералом, как SAMPLE_CASE экрана
})
```

- **Код** `NewCaseNotificationCode`: `load` — `plugs.show(TaskKindSocketDef, payload.kind, { refs: payload.refs })`; показ есть — `{ line: notice ?? title, case }`; нет (вида без вклада или вклад ответил «дела нет») — `{}`. `links` — `MyTasksScreenDef.at({ kind: payload.kind, key: payload.key })`. Вида нет среди `plugs.keys` — без вызова `show` (как `my-tasks.scode.ts:170`).
- **Представление** `new-case.view.ts`: `📋 Новое дело: <line>.`; без `line` — `📋 Новое дело.` (запасной текст сервиса, `service-module.md:95`). Кнопка — ссылка «▶️ К задаче».
- Чтение вклада — от имени получателя (`service-module.md:98`); у вклада заявки — ментор, у вкладов Ф1 — организатор.
- В Def и коде — ни одного имени потребителя (`service-module.md:13`).
- `TasksUiModuleDef.notifications` += `NewCaseNotificationDef`; регистрация в `runners/bot/src/ui/open-school-bot.ui-app.ts` (`notifications`).
- Генератор: `bun run gen notification tasks view-my-tasks new-case` (`node_modules/dmg-ui/docs/guides/gen-kinds.md:55`); `event` — вручную (`gen-kinds.md:93`).

### 5.5. Вид `stream.enrollmentRequest` (домен потоков)

- `STREAM_TASK_KINDS.enrollmentRequest = 'stream.enrollmentRequest'`; `StreamTaskRefs.enrollmentRequest = v.object({ studentId: F.uuid('записи-заявки'), userId: F.uuid('подавшего заявку'), streamId: F.uuid('потока') })` (`platform/domain/src/stream/stream-tasks.const.ts`). Ключ — `studentId`: повторная заявка после отказа — новая запись (`student.events.ts:46`), значит новое дело.
- **Конверт одним правилом** — `EnrollmentRequestTask.of({ studentId, userId, streamId }, mentorId)` → `{ key: studentId, refs: { studentId, userId, streamId }, executorIds: [mentorId] }` (`platform/domain/src/stream/enrollment-request-task.ts`, типы — `stream-tasks.types.ts`; образец — `QuestionnaireCompleteTask`).
- **ER «открыть»** `openEnrollmentRequestTask`: `on: [StudentEvents.requested]`, `touches: []`, `calls: [OpenTasksUcDef]`. Реализация читает поток (`streams.findById(streamId)`) → `mentorId()` (`stream.ar.ts:308`); потока нет — `ok()` без вызова и `warn` (сверка тоже его не заведёт). Без `quiet` — громко. Отказ `openTasks` — ответ реакции (лог), пропуск чинит сверка (D-OS-19).
- **ER «закрыть»** `closeEnrollmentRequestTask`: `on: [StudentEvents.requestApproved, StudentEvents.requestDeclined]`, `calls: [CloseTasksUcDef]`, исход `done`, ключ — `studentId`.
- **Иначе заявка не уходит** (сверено): из `requested` ведут только `approve` и `decline` (`student.ar.ts:79`–`:104`; прочие переходы отказывают `requested` — `:114`, `:126`, `:138`, `:151`, `:161`, `:171`, `:181`); поток с ждущей заявкой не завершить (`studentsSettled`, `platform/domain/src/stream/stream/stream.rules.ts:16`–`:20`; `isTerminal`, `student.ar.ts:363`), архив — только из завершённого (`stream.ar.ts:96`); удаления записей нет (`backend/stream/src/student/student.repo.ts` — только чтения и запись); смены ментора нет (`mentorId` — только при создании, `git grep -n mentorId -- platform/domain/src/stream/stream/uc/edit-stream.uc.ts backend/stream/src/stream/uc/edit-stream.uc.ts` — пусто). Смена ментора правкой данных — чинит сверка (закроет задачу прежнего, откроет новому — тихо).
- **Сверка** — новый Job `syncStudentTasks` (`platform/domain/src/stream/student/job/sync-student-tasks.job.ts`): `schedule: { kind: 'interval', intervalMs: DAY_MS, runAtStart: true }`, `scans: [StudentArDef]`, `calls: [SyncTasksUcDef]`. Реализация: `students.findRequested()` (новый запрос репозитория: `isRequested()`, D-87) → потоки одним `streams.findByIds` (`backend/stream/src/stream/stream.repo.ts:18`) → `{ ...EnrollmentRequestTask.of(view, mentorId), since: enrolledAt }` (момент подачи — `enrolledAt` заявки, `stream-members.dqs.ts:55`); записи без потока — пропуск; `job.forEach` по видам (сейчас один); пустой список тоже сверяется. Ф4 и Ф6 добавят в этот Job свои виды записи студента.
- **Рядом с `syncOrganizerTasks`, а не в нём:** тот сканирует участников группы (`scans: [GroupParticipantArDef]`, `platform/domain/src/stream/group-participant/job/sync-organizer-tasks.job.ts:18`) и назван по организаторам; дела записи студента — свой Job на `StudentArDef`. Уточнение плана § 3 («одно задание на виды потоков») и § 8 (вопрос 13) — § 13, «Вопросы».
- Регистрация — `StreamModuleDef.reactions`, `.jobs`; `dependsOn` уже содержит `TaskModuleDef`.
- `StudentEvents.requested.description` (`student.events.ts:25`) — «Потребитель — дело „заявка в поток“ ментору (задачи)».

### 5.6. Вклады UI

**`enrollmentRequestTask`** (`streams`, `decide-enrollment-request/`), `key: STREAM_TASK_KINDS.enrollmentRequest`, `reads: [ListEnrollmentRequestsUcDef, GetStreamUcDef, GetUsersByIdsUcDef]`, `data: { streamId: uuid, studentId: uuid, name: string, streamTitle: string }`.

| Текст | Шаблон (spec SC-1, SC-10) |
|---|---|
| `title` | «📨 {name} просится в поток «{streamTitle}»» |
| `lines` | «Поток уже идёт — без твоего решения человек ждёт.» |
| `notice` | «{name} просится в поток «{streamTitle}»» |

| Вариант | Вид | «что будет» | Вход | `done` | `catches` |
|---|---|---|---|---|---|
| `approve` «✅ Принять» | решение `ApproveEnrollmentRequestUcDef` | «начнёт учиться с первого шага и получит сообщение» | `confirm: ENROLLMENT_APPROVE_CONFIRM` — тот же, что у экрана заявки (вынос из `enrollment-request.screen.ts:58` в `platform/ui/src/streams/shared/enrollment-request-data.ts`) | «✅ Заявка принята: {name} начинает учиться.» | `REQUEST_NOT_PENDING` → «ℹ️ Это дело уже решено.»; `StudentErrors.NOT_FOUND`, `StreamErrors.NOT_FOUND` → «ℹ️ Решать уже не нужно: заявка не найдена.»; `ENROLLMENT_CLOSED` → «ℹ️ Принять нельзя: поток уже завершён. Заявку можно отклонить.»; `NO_STEPS` → «ℹ️ Принять нельзя: в программе потока нет шагов. Заявку можно отклонить.» |
| `decline` «❌ Отклонить» | решение `DeclineEnrollmentRequestUcDef` | «напишешь причину, человек её получит» | `fields: ['reason']` — как у экрана заявки (`enrollment-request.screen.ts:70`); смысл и подсказка — из `DeclineReasonVo` («Причина отказа», «Её увидит человек, подавший заявку»); пропуска нет — причина обязательна | «❌ Заявка отклонена: {name} получит причину.» | `REQUEST_NOT_PENDING`, оба `NOT_FOUND` — как у `approve` |

- Подсказки (`hint`) — как у действий экрана заявки (`enrollment-request.screen.ts:55`, `:68`).
- «Уже решено» — без исхода: заметке доступны только данные показа до нажатия (D-OS-19, «Цена»; spec SC-1 допускает «исход не прочитан»). Строки spec «…: заявка принята.» / «…: заявка отклонена.» не делаем — то же, что в Ф1.
- `ENROLLMENT_CLOSED` практически недостижим (завершить поток с ждущей заявкой нельзя — § 5.5), `NO_STEPS` — поток, у которого синхронизация сняла все шаги; оба — заметкой, а не отказом: дело остаётся, после заметки та же карточка (заявка ждёт), «❌ Отклонить» доступно. На экране заявки `ENROLLMENT_CLOSED` не перехвачен (`frontend/streams/logic/src/decide-enrollment-request/enrollment-request.scode.test.ts:252`) — там не меняем.
- `ACCESS_DENIED` решения не перехватывается: исполнитель задачи — ментор потока, смены ментора нет (§ 5.5).

**Код `EnrollmentRequestTaskPlugCode`** (`frontend/streams/logic/src/decide-enrollment-request/enrollment-request-task.pcode.ts`):

| `load` → показ | → «дела нет» | → бросок | карты |
|---|---|---|---|
| `refs` по `StreamTaskRefs.enrollmentRequest`; `listEnrollmentRequests({ streamId })` — заявка `studentId` в списке → `getStream` (название), `getUsersByIds` (имя) → `data`, `take { who: userId, since: requestedAt }` | `refs` не по схеме (чтений нет); заявки нет в списке (решена); `ACCESS_DENIED` или `StreamErrors.NOT_FOUND` списка | прочий отказ списка; отказ `getStream` (поток прочитан списком — отказ здесь дефект) | `commands`: `approve` → `{ streamId, studentId }`; `decline` → `{ streamId, studentId, reason }` из входа поля |

- Отказ `getUsersByIds` или профиля нет → `name` «Студент» (как список заявок, `enrollment-requests.scode.ts:28`); показ есть.
- `load` не зависит от `host`: на уведомлении — тот же показ без вариантов (`plug-unit.ts:147`).
- **Почему `listEnrollmentRequests`, а не `getStudentProgress`** (план § 3, «Контракты между слоями»): `getStudentProgress` — `allowAll`, исполнителя не проверяет, и считает отставание по всему составу потока (`backend/stream/src/student/uc/get-student-progress.uc.ts:51`–`:55`) на каждую карточку и каждое уведомление; `listEnrollmentRequests` — чтение экрана заявки: только ментор потока (D-OS-19, контракт п. 3: «не этому исполнителю — дела нет»), момент подачи в ответе. Уточнение плана — § 13, «Вопросы».

**`notice` вкладов Ф1** (spec SC-10):

| Вклад | `notice` |
|---|---|
| `groupJoinTask` | «{name} просится в группу студентов» |
| `groupOutsiderTask` | «в группе студентов участник без основания: {name}» |

`name` без профиля — «без имени» (Ф1): «📋 Новое дело: без имени просится в группу студентов.» — редкость: профиль заводит регистрация гостя по заявке (`group-join-request.notification.ts:17`–`:18`). Анкета — без `notice`: её дело открывается тихо.

**Переход «📋 Весь список» у `groupOutsiderTask`** — `go: { to: [GroupOutsidersScreenDef] }`, «что будет» — «откроется список всех, кто в группе без основания», `hint` — «Посмотреть всех без основания сразу»; код — `go.list: () => GroupOutsidersScreenDef.at({})`. Зачем: после ухода `studentGroupOutsider` в экран `groupOutsiders` не ведёт ничего — его единственный вход была ссылка этого уведомления (`platform/ui/docs/streams.md:36`; `git grep -n GroupOutsidersScreenDef -- platform/ui/src` — уведомление, сторис и модуль), а UI-07 требует достижимость от входов (`node_modules/dmg-ui/docs/reference/rules.md:24`; вариант вклада в замыкании учитывается). UI-03: переход на `start` сторис `reviewOutsiders` модуля вклада. Ряд кнопок карточки: `[🚪 Исключить] [✅ Оставить] [📋 Весь список]` первым рядом (R1 Ф1). Решение без человека, вопрос — § 13. У заявки в группу то же не нужно: `groupRequest` остаётся входом напоминания (`group-join-request-lingering-reminder.notification.ts:36`).

### 5.7. Регистрация и генератор

```bash
bun run gen notification tasks view-my-tasks new-case
bun run gen plug streams decide-enrollment-request enrollment-request-task tasks/shared/task-kind
bunx dmg-core gen er stream.student open-enrollment-request-task --calls task.openTasks --write
bunx dmg-core gen er stream.student close-enrollment-request-task --calls task.closeTasks --write
```

Аргументы — `node_modules/dmg-ui/docs/guides/gen-kinds.md:55`, `:57`; ER — `node_modules/dmg-core/docs/guides/event-reaction.md:26`; Job — по образцу `syncOrganizerTasks` руками или `gen job` (форма — `node_modules/dmg-core/docs/reference/gen.md`, **не сверено**). Маркеры `// gen:notifications`, `// gen:plugs` в UI-модулях есть (Ф1). Реестры: `CodeLoader.plug` вклада — `streamsCodes`; код уведомления — `tasksCodes`; представление — `tasks-chat.views.ts`.

### 5.8. Тест-киты

- **`TaskCaseHost`** (Ф1) — для кода вклада заявки, без правки.
- **Код уведомления** — `ReadStub.answerShow(TaskKindSocketDef, kind, show)` (`service-module.md:99`): ветки «показ с `notice`», «показ без `notice`», «показа нет», «вида нет среди ключей».
- **`TasksWorld`** (`frontend/tasks/logic/src/tasks-world.test-kit.ts`) — ответ `listMyTasks` с учётом `task` (страница по виду и ключу); образец сборки — прежний.
- **Домен** — фикстуры задач и потоков прежние (`platform/domain/src/stream/student/student.fixture.ts`, тест-набор задач).

### 5.9. Новая форма для потребителей — таблица отказов

Новая форма — вход `quiet` у `openTasks` и параметры `kind`/`key` у экрана.

| Неверное объявление или вход | Отказ или итог | Где ловится |
|---|---|---|
| `quiet` не булево | отказ входа UC | схема UC — тест не пишется |
| владелец забыл `quiet` у дела о своём действии | «Новое дело» человеку о том, что он сам начал | ревью вида (D-OS-19, контракт п. 2 — правка architect § 9); тест ER анкеты |
| `kind` не по форме `<модуль>.<имя>` в адресе | адрес не разобран: беседа — «Ссылка не найдена.»/«Прежний экран не восстановлен» (Ф1 § 10) | схема параметров — тест не пишется |
| `key` длиннее 100 | то же | то же |
| `kind` без `key` или наоборот | как без ключа — первая карточка | С-12 |
| вид дела без вклада в наборе | «📋 Новое дело.» без строки; ссылка — на «Мои задачи», где карточка «реши по сообщению» | Н-3 |
| вклад без `notice` | строка из `title` | Н-2 |

## 6. Сохраняемое поведение

Не меняется (К-13; эталон — код на `678232b34` и его тесты):

1. Экран заявки в поток (`enrollmentRequest`) и список заявок: вход с карточки потока «📨 Заявки», решения, подтверждение, причина, перехваты (`frontend/streams/logic/src/decide-enrollment-request/enrollment-request.scode.test.ts`).
2. Сообщения подавшему: «Ментор принял тебя», «Ментор отклонил» с причиной (`enrollment-approved`, `enrollment-declined`).
3. Экран заявки в группу (`groupRequest`) и напоминание организаторам через 3 дня со ссылкой на него; сообщения подавшему в группу.
4. Карточки Ф1 «Моих задач»: тексты, решения, заметки, ряды кнопок; анкета — без строк «о ком» и «Ждёт».
5. «Мои задачи» без ключа в адресе — как в Ф1: листание, обход «дела нет», счёт.
6. Дела организатора открываются теми же реакциями и закрываются теми же событиями; сверка организаторов и анкет — без изменений, кроме «тихо».

## 7. Случаи

**Порядок работы.** Домен — по одному (новое поведение): красный → зелёный на каждый случай Д-* и П-*. UI — пачкой, как Ф1: 1) базовая линия — `bun test runners/bot/tests/e2e/tasks.e2e.test.ts` (10) зелёный; 2) красные: Е-1…Е-6, вклад, код уведомления, код экрана; 3) код; 4) перевод прежних e2e на новые входы (§ 7, «Перевод e2e») — правка только входов и текстов уходящих уведомлений, ожидания эффектов прежние; 5) снимки, документы.

### Домен задач — тесты Ar, DCS, UC

*От очевидного к неочевидному.*

- Д-1 (Ar, `task.ar.test.ts`). `create` с `announce: true` — событие `opened` с `kind`, `key`, `refs`, `executorId`; с `announce: false` — событий нет; `restore` — событий нет.
- Д-2 (DCS, `task-opening.dcs.test.ts`). Новому исполнителю — задача с событием; два новых — два события; один уже открыт — событие только у второго; повтор исполнителя во входе — одно событие; открыт с теми же или новыми `refs` — без события; `quiet: true` — новые задачи без событий.
- Д-3 (DCS, `task-sync.dcs.test.ts`). Задачи, открытые сверкой, — без событий (недостающее дело, недостающий исполнитель у известного дела).
- Д-4 (UC, `backend/task/src/task/uc/open-tasks.uc.test.ts`). Публикуется `task.task.opened` — по одному на новую задачу (по имени и payload, `events.md` § 6); повтор того же входа — ничего; `quiet: true` — ничего; закрыть и открыть снова то же дело — событие (новая задача).
- Д-5 (UC, `sync-tasks.uc.test.ts`). Сверка с недостающими делами — событий нет.
- Д-6 (DQS, `my-tasks.dqs.test.ts`; UC `list-my-tasks.uc.test.ts`). `pageOf`: открытая задача — её номер «давние первыми»; закрытая, чужая (тот же вид и ключ у другого исполнителя), неизвестная — `undefined`. UC: `task` найден — его страница при любом `page`; не найден — `page`, без `page` — 0.

### Домен потоков и анкет — тесты ER, Job, репозитория

- П-1 (ER, `backend/stream/src/student/er/open-enrollment-request-task.er.test.ts`). `requested` → `openTasks { kind: 'stream.enrollmentRequest', key: studentId, refs: { studentId, userId, streamId }, executorIds: [ментор потока] }`, без `quiet`; потока нет — вызова нет, ответ `ok`; отказ `openTasks` — ответ реакции.
- П-2 (ER, `close-enrollment-request-task.er.test.ts`). `requestApproved` и `requestDeclined` (`test.each`) → `closeTasks { kind, key: studentId, outcome: 'done' }`.
- П-3 (Job, `backend/stream/src/student/job/sync-student-tasks.job.test.ts`). Ждущие заявки двух потоков с разными менторами → один `syncTasks` вида с делами: ключ, `refs`, исполнитель — ментор своего потока, `since` — `enrolledAt` заявки; принятая, отклонённая и учащаяся записи в дела не идут; заявка без потока — пропуск; заявок нет — `syncTasks` с пустым списком; отказ `syncTasks` — в отчёте `forEach`.
- П-4 (репозиторий, тест json-репо и фейка). `findRequested` — только записи со статусом «заявка».
- П-5 (общее правило). ER и Job строят дело одним конвертом `EnrollmentRequestTask.of` — тест конверта не пишется отдельно: его ветки — в П-1 и П-3 (образец анкеты — так же).
- П-6 (ER анкеты, `open-questionnaire-task.er.test.ts`). Вход `openTasks` — с `quiet: true`; Likert-анкета — вызова нет (прежнее).
- П-7 (ER организатора, прежние тесты `open-join-request-tasks.er.test.ts`, `open-outsider-tasks.er.test.ts`). Вход без `quiet` — проверка ключа отсутствия (громко).

### Код UI — `RuntimeKit`

*Вклад заявки — через `TaskCaseHost` (`enrollment-request-task.pcode.test.ts`).*

- З-1. Заявка в списке: показ — `title` «📨 Алия Студентова просится в поток «…»», `lines`, `notice`, варианты «подпись — что будет»; `take { who: userId, since: requestedAt }`; чтения — список заявок потока, поток, профили одним вызовом.
- З-2. «Принять» — сначала подтверждение (тексты — `ENROLLMENT_APPROVE_CONFIRM`); «Да» → `approveEnrollmentRequest { streamId, studentId }`, исход `stayed`, заметка «✅ Заявка принята: Алия Студентова начинает учиться.».
- З-3. «Отклонить» без ввода — UC не вызван, исход — запрос поля `reason`; с причиной → `declineEnrollmentRequest { streamId, studentId, reason }`, заметка «❌ Заявка отклонена: Алия Студентова получит причину.».
- З-4. Профиля нет и отказ `getUsersByIds` (`test.each`) → «Студент» в текстах и заметке, показ есть.
- З-5. Заявки нет в списке; `ACCESS_DENIED`; `StreamErrors.NOT_FOUND` списка → дела нет.
- З-6. `refs` не по схеме → дела нет, чтений нет.
- З-7. Прочий отказ списка; отказ `getStream` → бросок с кодом в `kit.faults` (урок Ф1, ответ tech-lead 3).
- З-8. Перехваты (`test.each` код × вариант): `REQUEST_NOT_PENDING`, `StudentErrors.NOT_FOUND`, `StreamErrors.NOT_FOUND` у обоих; `ENROLLMENT_CLOSED`, `NO_STEPS` у `approve` — своя заметка § 5.6.

*Вклады Ф1 (дополнение прежних тестов).*

- Ф-1. `groupJoinTask`: `texts.notice` — «Алия Студентова просится в группу студентов»; без профиля — «без имени просится…».
- Ф-2. `groupOutsiderTask`: `texts.notice` — «в группе студентов участник без основания: Аскар Жумабаев».
- Ф-3. `groupOutsiderTask`: «📋 Весь список» → адрес `groupOutsiders {}`, UC не вызван.

*Код уведомления (`new-case.ncode.test.ts`, `ReadStub.answerShow`).*

- Н-1. Показ с `notice` → `line` = `notice`, `case` — показ; `plugs.show` — вид и `{ refs }` из события.
- Н-2. Показ без `notice` → `line` = `title`.
- Н-3. Показа нет; вида нет среди ключей места → данных без `line` и `case`, `show` для чужого вида не зовётся.
- Н-4. Ссылка — `myTasks { kind, key }` из события.

*Представление (`new-case.view.test.ts`, только то, чего снимок не различает).*

- В-1. С `line` — «📋 Новое дело: <line>.»; без — «📋 Новое дело.».

*Код экрана «Мои задачи» (`my-tasks.scode.test.ts`, `TasksTestSet`).*

- С-10. `kind` и `key` своей открытой задачи → первое чтение `listMyTasks` с `task`, карточка этой задачи на её странице, «k из N» прежний.
- С-11. Ключ найден, вклад ответил «дела нет» → соседняя карточка (прежний обход), без строки об ушедшем деле.
- С-12. Только `kind` или только `key` → как без ключа (`task` в чтение не идёт).
- С-13. Ключ не найден (мир отвечает страницей `page`/0) → первая карточка; дел нет — «Ничего не ждёт».
- С-14. `prev`/`next` с экрана, открытого по ключу, — адрес `{page}` без `kind`, `key`.

*Снимки — превью бота (`runners/bot/src/ui/open-school-bot.preview.test.ts`).* Уходят 14 примеров трёх уведомлений; новые — 5 примеров `newCase` (`notice`, `titleOnly`, `noCase`, `long` — строка не короче `notice` заявки с длинными именем и потоком, `markdown`); пример `long` экрана `myTasks` — правка § 5.3. Ревьюер читает diff `.snap`.

### e2e (`runners/bot/tests/e2e/tasks.e2e.test.ts`, `BotWorld`)

Уровень — путь человека сквозь сборку: только здесь видно, что событие задач дошло до уведомления, вклад собран на уведомлении и на экране, ссылка открыла нужную карточку.

- **Е-1. Заявка → «Новое дело» → «▶️ К задаче» → «Принять».** Мир `streams-enroll-request-e2e` (гость 1001, ментор 1004, «JS Core — Поток 2» идёт). Гость подаёт заявку → ментору ровно одно сообщение «📋 Новое дело: Гость просится в поток «JS Core — Поток 2».» с кнопкой «▶️ К задаче» (после тишины `QUIET_MS`; сообщения «Заявка в поток» нет) → нажатие → «📋 Мои задачи · 1 из 1», «📨 Гость просится…», «Поток уже идёт…», «👤 Кто:», «⏳ Ждёт: с сегодня», строки «✅ Принять — …», «❌ Отклонить — …»; **ряды** `[[✅ Принять, ❌ Отклонить], [👤 Профиль], [↩️ Главное меню]]` (`rowsOf`, R1 Ф1) → «✅ Принять» → подтверждение → «Да» → «✅ Заявка принята: Гость начинает учиться.» и «Ничего не ждёт…» → гостю «Ментор принял тебя»; запись — `active`.
- **Е-2. «Отклонить» с карточки.** То же до карточки → «❌ Отклонить» → вопрос причины без кнопки пропуска → «   » (пробелы) → шаг ждёт: запись `requested`, `declineEnrollmentRequest` не дошёл (текст ответа — фактический, **не сверено**, где ловится пустая после обрезки причина: шаг мастера или отказ UC) → «Нет мест в группе» → «❌ Заявка отклонена: Гость получит причину.» → гостю «Ментор отклонил» с причиной; запись `declined`.
- **Е-3. Уже решено.** Ментор открыл карточку; заявку принимают в обход карточки (`world.app.apiApp.dispatch` `approveEnrollmentRequest` от ментора, образец — `runners/bot/tests/e2e/mentoring.e2e.test.ts:81`) → «✅ Принять» → «Да» → «ℹ️ Это дело уже решено.» и «Ничего не ждёт…».
- **Е-4. «▶️ К задаче» на решённое и на чужое.** (а) Ментор решил заявку на экране заявки (карточка потока → «📨 Заявки») → «▶️ К задаче» в прежнем «Новом деле» → «Мои задачи» без этой заявки («Ничего не ждёт»), сбоя нет. (б) Ссылка `/start <код>` с адресом `myTasks { kind: 'stream.enrollmentRequest', key: <чужая заявка> }` — файл ссылки в `links/open-school-bot`, как Е-2 Ф1 → свои дела, карточки чужой заявки нет.
- **Е-5. Сверка не дублирует.** После Е-1 до решения — `world.restart()` (сверка `runAtStart`) → второго «Новое дело» нет, «📋 Мои задачи (1)» в меню. Тихое заведение ждущих на выпуске — уровень Job и DCS (П-3, Д-3): в мире нет записи-заявки (`runners/bot/tests/worlds/types.ts:197` — статусы без `requested`), расширять мир ради e2e не нужно.
- **Е-6. Лежащее «Заявка в поток».** Снимок беседы ментора: запись кнопки уведомления (`kind: 'notice'`, `node_modules/dmg-ui/packages/chat-ui/src/conversation/conversation.types.ts:202`–`:211`) с `notification` прежнего `enrollmentRequested` и `action: 'approve'` — подмена в снимке между остановкой и стартом, как Е-1 Ф1 (`rewriteSnapshot`) → нажатие → ответ «Кнопка устарела.» (`runners/bot/src/ui/open-school-bot.const.ts:63`), `approveEnrollmentRequest` не вызван, запись `requested`; следом — меню или нет, **не сверено** — закрепить фактическое.
- **Е-7. Организатор — «Новое дело».** Заявка в группу без основания → каждому организатору «📋 Новое дело: Аскар Жумабаев просится в группу студентов.» → «▶️ К задаче» → карточка Ф1 с прежними рядами; сообщения «🙋 Заявка в группу студентов: …» нет. Вошёл в обход → «📋 Новое дело: в группе студентов участник без основания: Аскар Жумабаев.»; на карточке «📋 Весь список» → экран «Участники без основания». Ряды участника — `[[🚪 Исключить, ✅ Оставить, 📋 Весь список], [👤 Профиль], [↩️ Главное меню]]` (правка проверки Ф1 `tasks.e2e.test.ts` R3).
- **Е-8. Анкета тихо.** В Х-2 Ф1 (начатая анкета): «Новое дело» желающему не приходит.

**Перевод e2e на новые входы** (ожидания эффектов — прежние):

| Тест | Было | Станет |
|---|---|---|
| `streams-enroll.e2e.test.ts:440` (12) | «✅ Принять» в «Заявке в поток» | карточка потока → «📨 Заявки» → заявка → «✅ Принять» → «Да» (экран сохраняется, К-13); ожидания о «Ментор принял тебя» прежние; путь через «Новое дело» — Е-1 |
| `streams-enroll.e2e.test.ts:474` (13) | ссылка «Заявки в поток» → экран | тот же вход, что 12; шапка файла `:39`–`:41` |
| `profile.e2e.test.ts:216`–`:244` | ссылка «Заявки в поток» → экран → «Профиль» → «Назад» | вход с карточки потока; проверка «Назад — к заявке» прежняя |
| `streams-group.e2e.test.ts:331` | организатору «вошёл участник без основания» | «📋 Новое дело: в группе студентов участник без основания» (константа `OUTSIDER`) |
| `:386`, `:424`, `:461`, `:765` (экран `groupRequest`) | ссылка «Заявка в группу студентов» уведомления | ссылка напоминания «ждёт 3 дня» (часы мира, как `:516`) — экран и его ожидания прежние; прихода «Нового дела» — Е-7 |
| `:572`, `:638`–`:690` (экран `groupOutsiders`) | ссылка «Участники без основания» уведомления | «Новое дело» → «▶️ К задаче» → «📋 Весь список» |
| `:665`, `:694`, `:719` («организатору тишина» / «одно сообщение») | счёт по тексту уходящих уведомлений | тот же счёт по «📋 Новое дело» |

**Не проверяем повторно:** схемы входа UC и параметров (§ 5.9); сборку показа на уведомлении и подстановки — пакет; права и правила решений заявки — тесты домена потоков (`approve-enrollment-request.uc.test.ts`, `decline-enrollment-request.uc.test.ts`); тексты карточек дословно — тесты вкладов и снимки (в e2e — первые строки и ряды); «вариант виден, пока показ в `at`» — пакет.

**Пересмотр тестов** (TST-08, `docs/guides/architecture/rules.md:35`): удаляются тесты трёх уходящих `ncode` (`enrollment-requested.ncode.test.ts`, `group-join-request.ncode.test.ts`, `student-group-outsider.ncode.test.ts`) — их поведение (данные и ссылка уведомления) уходит вместе с Def; что защищали — «имя и поток читаются от имени получателя», «ссылка на экран решения» — держат Н-1…Н-4 и З-1. Остальные тесты модулей `tasks`, `streams` — без удаления; таблица — в сдаче, если удалится что-то сверх этих трёх.

## 8. Критерии приёмки фазы

Ожидаемые итоги «было» — прогоны на `678232b34`.

1. `bun run check` — зелёный.
2. Тесты домена: `openTasks` публикует `task.task.opened` один раз на новую задачу исполнителя; повтор и `quiet` — без события; сверка — без события (Д-1…Д-6); ER и Job вида (П-1…П-4); анкета тихо (П-6).
3. `bun test runners/bot/tests/e2e/tasks.e2e.test.ts` — зелёный, в том числе Е-1…Е-8; переведённые `streams-enroll`, `profile`, `streams-group` — зелёные.
4. `git grep -n -E "EnrollmentRequestedNotificationDef|GroupJoinRequestNotificationDef|StudentGroupOutsiderNotificationDef" -- platform runners frontend` — пусто (было: 53 строки — та же команда с `| wc -l` на `678232b34`; список — § 3 «Уходит»).
5. `git grep -l "PlugDef.define" -- platform` — 4 файла (+ `enrollment-request-task.plug.ts`); `git grep -n "sockets:" -- platform/ui/src/tasks` — экран и уведомление.
6. `bun run arch:check` — 0; правила фазы: MAN-06, MAN-08, MAN-13, UI-03, UI-06, UI-07, UI-13, UI-19, UI-41, UI-44…UI-47, D-OS-20.
7. `bunx dmg-core docs show DISC-OS-58 | grep -c "enrollment-requested"` — 0; D-OS-8 и D-OS-19 правлены по § 9.
8. `bun run docs:check`, `bunx dmg-core docs --check`, `bun run docs:gen:check` — зелёные.
9. Вклад читает заявку чтением ментора: `git grep -n "GetStudentProgressUcDef" -- platform/ui/src/streams/decide-enrollment-request frontend/streams/logic/src/decide-enrollment-request` — пусто.

## 9. Документы

Места — тем же поиском, что в § 2. Факт «о новом деле сообщает модуль задач» живёт в `platform/ui/docs/tasks.md` (новый § «Новое дело»), «событие и тихо» — в `platform/domain/docs/task.md` § 3; остальные — ссылкой.

| Документ | Что |
|---|---|
| `docs/decisions.md`, D-OS-19 | architect: контракт вида п. 2 — «ER „открыть“ громко или тихо (`quiet`) — решает владелец: тихо — дело о собственном действии исполнителя; сверка всегда тихо»; в теле — «`openTasks` публикует `task.task.opened` на новую задачу, на него — уведомление „📋 Новое дело“ UI-модуля `tasks` (строка — `notice` вклада)»; «Почему» — потребитель события только UI, цикла нет; подпись — «architect (событие „дело открыто“, Т3 Ф2), 2026-12-…» |
| `docs/decisions.md`, D-OS-8 | «Уточнено (Т3 Ф2): уведомление о деле — „📋 Новое дело“ модуля задач со ссылкой „▶️ К задаче“; действие „✅ Принять“ в сообщении о заявке снято вместе с ним. Действия с UC остаются у уведомлений занятия с коротким сроком ответа — „скоро закроется“, „закрыто по таймеру“ (D-UI-147 `dmg-ui`: через экран ответ стоил бы двух нажатий); действия-ссылки (D-UI-168) — ссылка наружу, не решение.» |
| `docs/roadmap/discussion.md`, DISC-OS-58 | п. 2 удаляется (решённый пункт удаляется из записи — «Суть»); остаются пп. 1, 3, 4 |
| `platform/domain/docs/task.md` | § 1 `:11` — виды и у ментора; § 3 — «Открыть» громко или тихо, событие «дело открыто»; § 7 `:50` — строку «событий у модуля нет» снять; виды — `stream.enrollmentRequest` |
| `platform/ui/docs/tasks.md` | § 1 `:11` — «уведомления владельцев о деле заменяет „Новое дело“»; § 2 — вход «▶️ К задаче» (ключ в адресе, закрытый и чужой — с первой карточки); § 5 `:37` — `enrollmentRequestTask`; новый § «Новое дело» (`notice`/`title`, тихо — сверка и своё действие) |
| `platform/ui/docs/streams.md` | `:34` — заявка в поток: «📨 Заявки» карточки и дело «Моих задач»; `:36`, `:44` — `decideGroupJoin` — ссылка напоминания, `reviewOutsiders` — переход «📋 Весь список» с карточки дела; `:54` — заявка в поток — вклад `enrollmentRequestTask` |
| `platform/domain/docs/school.md` | `:79`, `:81` — организаторам «📋 Новое дело» со ссылкой на карточку; список — с карточки |
| `docs/roadmap/tasks-system.md` | `:40`–`:41`, `:56` — «есть дело» от модуля задач — с Т3 Ф2 («📋 Новое дело»), окна и напоминания — Т4 |
| `docs/product/about/voice.md:35` | из «Ещё нет в боте» убрать «уведомления „Новое дело“» |
| `platform/ui/docs/mentoring.md:50` | заявка в поток — уже дело (Т3 Ф2) |
| `platform/ui/docs/learning.md:39` | «исключение для занятия записано в D-OS-8 (уточнение Т3 Ф2)» вместо «не решено (DISC-OS-58)» |
| `docs/guides/testing/live-run/stream-late-enrollment.case.js:17`, `:24` | принять — через «Новое дело» → «▶️ К задаче»; отклонить — карточка потока → «📨 Заявки» или карточка дела |
| комментарии кода (§ 2) | `task.ar.ts:36`, паспорт `task.module.ts`, `student.events.ts:25`, JSDoc трёх сторис |
| `docs/state/` | `bun run docs:gen` |
| `platform/domain/docs/stream.md` | не затронут: § 6 уведомления о заявке не называет |

Правка D-OS-8 о занятии — по DISC-OS-58 решает Нурболат с ux (`docs/roadmap/discussion.md:320`); бриф даёт текст варианта «(а) уточнить решение под код» — § 13, «Вопросы».

## 10. Данные и доступ

**Данные** (data-keeper). Триггеры: уходят уведомления, кнопки которых лежат в лентах; новый вид задач; новые параметры адреса. Живые данные не читались.

| Что | Было | Станет | Новый код читает старое | Откат (старый код читает новое) | Действие |
|---|---|---|---|---|---|
| запись задачи (`data/task/tasks.json`) | `TaskState` | без новых полей; вид `stream.enrollmentRequest` — строка | да | да: вид без карточки — «реши по сообщению» | — |
| кнопка «✅ Принять» в лежащем «Заявка в поток» | действие уведомления | Def нет | нажатие → `unknown` (`node_modules/dmg-ui/packages/core/src/runtime/notification-actions.ts:63`) → «Кнопка устарела.» (`conversation-notices.ts:144`, текст бота — `open-school-bot.const.ts:63`); заявку не трогает | — | Е-6; это не случай Е-3 Ф1 (там живой экран без действия молчал с `error`): здесь путь уведомления, «неизвестное» штатно |
| ссылка «📨 Заявка в поток» в лежащем «Заявка в поток» | адрес `enrollmentRequest {streamId, studentId}` | экран есть | открывает экран: ждёт — решения, решена — «Заявка уже рассмотрена» | — | — |
| ссылки лежащих «Заявка в группу студентов», «Участник без основания» | `groupRequest`, `groupOutsiders` | экраны есть | открываются | — | — |
| снимки бесед и ссылки на `myTasks {page}` | `{page}` | `{page?, kind?, key?}` | да: подмножество | да: старый код не примет `kind`/`key` — «Прежний экран не восстановлен» (Ф1 § 10) | — |
| заявки, ждущие на выпуске | дела нет, было сообщение «Заявка в поток» | сверка при старте заводит дело тихо (К-12) | — | — | П-3; число ждущих заявок на проде — **не сверено** (живые данные), на решение не влияет |

Скрипта миграции нет. Рост `task/tasks.json` — плюс одно дело на заявку (C-DEBT-91, строка проверки выпуска — plan.md § 5).

**Доступ** (security-auditor). Триггер — ввод человека: параметры адреса «▶️ К задаче».

| Что открыто | Сценарий | Чем закрыто |
|---|---|---|
| `kind`, `key` в адресе `myTasks` (ссылка `/start`, `/link`, лежащая кнопка) | подставить ключ чужого дела — увидеть его карточку | `listMyTasks` ищет только среди открытых задач вызывающего (`list-my-tasks.uc.ts:40`): чужой ключ даёт ту же страницу, что несуществующий, — оракула «есть ли такое дело у другого» нет; `refs` для вклада — из задачи домена, не из адреса |
| форма параметров | мусор, длинная строка | `TaskKind` (форма `<модуль>.<имя>`, `task.state.ts:8`) и `key` до 100 — адрес не разобран, экран не открыт |
| «Новое дело» | чужое дело в сообщении | получатель — `executorId` события, его выбрал владелец; показ вклада читается от имени получателя (`service-module.md:98`); вклад заявки — чтением ментора (`canDecideRequests`) |
| вклад заявки | не-ментор открыл карточку | задача — только ментору потока; чтение — политика ментора: `ACCESS_DENIED` → «дела нет»; решения — `canDecideRequest` |

След решений — лог операций (`data/oplog/`), как у экрана заявки.

## 11. Не покрыто платформой

- **Адрес после загрузки.** Экран не может сменить свой адрес после загрузки («открыт по ключу → дальше по номеру»): перечитывание после варианта идёт на тех же параметрах (`screen-unit.ts:488`). Обход — без строки «дела уже нет» (§ 5.3). Заявки нет; кандидат — при втором экране с адресом «на объект в списке».
- **Превью вклада** (Ф1 § 11) — снова: карточка заявки в поток и строка «Нового дела» в снимках не видны (примеры — условный вклад). Обход — тесты вклада (З-1), e2e Е-1, Е-7. Кандидат заявки `dmg-ui` уже в журнале работы.
- Своё действие у «Нового дела» по виду («✅ Принять» одним нажатием) — кандидат платформе и Т4 (журнал работы, круг 2), не в фазе.

## 12. Комнаты

**Одна комната реализации, Opus.** Почему не две: доменная часть мала (событие и флаг в задачах, выбор страницы по ключу, ER и Job вида) и без UI не проверяется сквозь — главный критерий фазы (Е-1) идёт от события до кнопки; контракты между слоями здесь же названы (§ 5.1–5.4), передача между комнатами добавила бы сверку контрактов без выигрыша. Первое событие модуля задач и первое уведомление с местом — эталон для Ф4–Ф6 (plan.md, Ф2: «Комната: одна, Opus»).

**Ритм:** домен — по одному (красный → зелёный на каждый Д-*, П-*), затем UI пачкой по образцу Ф1 (§ 7, «Порядок работы»). Файлы — все из § 2. Правки D-OS-19 и D-OS-8 — architect в той же комнате после кода. Ревью — отдельной комнатой (reviewer, voice — новые тексты § 5.6, § 5.4).

## 13. Риски, решения, вопросы, вердикты

### Риски

- **Порядок реакций** (`node_modules/dmg-core/docs/guides/event-reaction.md`, «Порядок реакций»). «Новое дело» строится реакцией уведомлений на `task.task.opened` после реакции потоков на `requested`: если ментор решит заявку раньше, чем уведомление прочтёт вклад (экран заявки с карточки потока), вклад ответит «дела нет» — придёт «📋 Новое дело.» без строки, ссылка откроет «Мои задачи» без этой заявки. Окно — доли секунды; приемлемо.
- **Сбой чтения вклада на уведомлении** — бросок вклада = дефект кода уведомления: сообщения нет, `error` в логе (`ui-notifier.ts:399`–`:415`); дело в «Моих задачах» есть. Раньше сбой чтения уведомления «Заявка в поток» тоже давал «доставки не будет» (`stream-student-card.ts:22`–`:23`).
- **Место на уведомлении в проекте — впервые**; путь пакета прочитан по коду (`ui-notifier.ts:315`–`:329`, `ui-set-def.ts:44` — `plugsOf` для любого хозяина), прогоном в пакете не найден (тестов `notice` на уведомлении в `node_modules/dmg-ui` нет — `find … -name "*.test.ts"` по `sockets`/`notice` пусто). Первым красным шагом UI — Е-1: он и снимает вопрос; отказ — заявка `dmg-ui`, фаза стоит.
- **Пустая после обрезки причина** (Е-2) — где ловится и что пишет бот, **не сверено**: закрепить фактическое; если ввод уходит в UC и отказ не ложится на поле — вопрос tech-lead UI (заявка `dmg-ui` или `catches` с полем).
- **Лежащая кнопка «✅ Принять»** — меню после «Кнопка устарела.» по коду не открывается (`conversation-notices.ts:144` — только ответ); spec SC-13 ждёт «и главное меню» — расхождение с принципом `docs/product/path-principles-chat.md:18`, **не сверено** прогоном (Е-6). Если меню нет — строка в журнал и вопрос менеджеру: заявка `dmg-ui` («неизвестное действие уведомления → вход в начало») рядом с кандидатом Ф1 о живом экране.
- **Тексты без голоса:** «Поток уже идёт — без твоего решения человек ждёт.», «начинает учиться», «получит причину», заметки `ENROLLMENT_CLOSED`/`NO_STEPS`, «📋 Весь список», `notice` трёх видов (из spec), «📋 Новое дело.» — voice на ревью фазы.
- **Лишние чтения** — вклад заявки читает список заявок потока на каждую карточку и уведомление; список мал (ждущие заявки одного потока).

### Решено без человека

| Вопрос | Выбранное | Как переиграть |
|---|---|---|
| где публикуется `task.opened` | агрегат: `TaskAr.create` по флагу `announce`; UC `openTasks` — `emits` | дёшево |
| «тихо» | вход `quiet` у `openTasks`, решает владелец (анкета); сверка всегда тихо | дёшево |
| payload | `kind`, `key`, `refs`, `executorId` — без `taskId`: подписчику не нужен (`events.md` § 5, «Лишние данные») | дёшево до второго подписчика |
| «▶️ К задаче» | `myTasks {kind, key}`, выбор страницы — в домене (`listMyTasks.task`) | средне: адрес по `taskId` — ломает ссылку после повторного открытия |
| закрытый или чужой ключ | первая карточка без строки «дела уже нет» (§ 5.3) | дёшево при заявке `dmg-ui` «адрес после загрузки» или признаке «заметка варианта была» |
| чтение вклада заявки | `listEnrollmentRequests` вместо `getStudentProgress` плана | дёшево |
| сверка вида | новый Job `syncStudentTasks` на записи студента; `syncOrganizerTasks` не трогаем | дёшево: слить — переименование Job и граф |
| имя без профиля | «Студент» (как список заявок) | дёшево |
| «уже решено» | без исхода, «ℹ️ Это дело уже решено.» (как Ф1) | дорого: заявка платформе |
| `ENROLLMENT_CLOSED`, `NO_STEPS` на карточке | заметки «Принять нельзя: …; можно отклонить» | дёшево |
| вход в «Участники без основания» | вариант-переход «📋 Весь список» на карточке участника | средне: убрать экран и сторис (тесты, снимки, документы) — вопрос ниже |

### Вопросы

- **Менеджеру (до старта реализации): «Участники без основания».** После ухода уведомления экран недостижим (UI-07). Бриф решил: переход «📋 Весь список» с карточки дела — сохраняет экран (К-13) малой ценой. Альтернатива — убрать экран и сторис: карточки «Моих задач» делают то же по одному, «k из N» отвечает «сколько»; цена — удаление экрана, его кода, тестов, снимков, двух e2e и строк `school.md:81`, `streams.md`. Это продуктовое (организатор теряет обзор списком) — решает product/ux; бриф идёт с вариантом «переход», если ответа нет. *Ответ менеджера (product, ux — решено без человека):* переход «📋 Весь список» — да: обзор списком у организатора остаётся (К-13, «Функциональность человека не теряется»), переиграть дёшево. Строка — spec § 6.
- **Менеджеру: уточнения плана.** § 3 «Контракты между слоями», строка «чтения вкладов»: заявка — `listEnrollmentRequests`, не `getStudentProgress` (§ 5.6); § 3 «Потоки — виды» и § 8 (вопрос 13): «одно задание на виды записи студента (`syncStudentTasks`), организаторские — прежнее» (§ 5.5); § 3 «UI»: переход «📋 Весь список» у вклада участника. Внести в план. *Ответ менеджера:* внесено в план § 3 и § 8.
- **Менеджеру → Нурболат с ux (не блокирует код): D-OS-8 и занятие.** Текст § 9 — вариант «(а) уточнить решение под код» DISC-OS-58 п. 2: действия у уведомлений занятия — исключение с доводом D-UI-147. Если выбран «(б) привести код к решению» — п. 2 не закрывается в Ф2, из него уходит только заявка в поток. *Ответ менеджера:* за Нурболата не решаем — выбор (а)/(б) по DISC-OS-58 его с ux. В Ф2: из DISC-OS-58 п. 2 уходит только упоминание «✅ Принять» заявки в идущий поток (уведомления больше нет); пункт остаётся открытым об уведомлениях занятия; **D-OS-8 не правится**. Строку § 9 о «Уточнено» в D-OS-8 — не исполнять.
- Человеку напрямую — нет.

### Вердикты

- **tech-lead (домен и прикладной слой):** согласен — событие у агрегата задачи одним флагом через единственное правило открытия; сверка тихая без второго пути; вид заявки — конверт одним правилом, ER «открыть»/«закрыть» по всем переходам из `requested` (других нет — сверено), сверка — свой Job на записи студента. Замечание — уточнение плана (Job, чтение вклада) → менеджеру.
- **tech-lead (UI):** согласен — уведомление сервиса с местом, ссылка по виду и ключу, вклад заявки на чтении ментора, `notice` вкладов Ф1, три уведомления уходят по списку. Замечание — экран «Участники без основания» терял вход; закрыт переходом, вопрос о сносе → менеджеру.
- **test-designer (домен):** согласен — критерий «один раз на исполнителя, тихо и повтор — без события» разложен на Ar, DCS, UC (Д-1…Д-5); выбор страницы — DQS и UC (Д-6); ER и Job — П-1…П-4; анкета тихо — П-6.
- **test-designer (UI):** замечание — место на уведомлении в пакете прогоном не проверено, а превью вклада не видит → Е-1 первым красным, Н-1…Н-4 через `ReadStub.answerShow`; пустая причина (Е-2) и меню после устаревшей кнопки (Е-6) — закрепить фактическое → исполнителю. Остальное согласен: каждый критерий § 8 — со случаем; ряды карточек — в Е-1, Е-7 (урок R1); прежние e2e переводятся по таблице без ослабления ожиданий.
- **architect:** согласен — первое событие модуля задач публикует агрегат, подписчик один — UI-уведомление; связей домена не добавляет (`dependsOn: []` у задач остаётся, потоки → задачи уже есть); контракт «задачи → уведомление»: событие несёт вид, ключ, `refs` и исполнителя — ровно то, что нужно месту (`given.refs`) и ссылке; правки D-OS-19 и D-OS-8 — § 9. Замечание — «тихо» решает владелец: ревью нового вида спрашивает, не дело ли это о собственном действии (строка в D-OS-19, контракт п. 2).
- **security-auditor:** согласен — параметры «▶️ К задаче» недоверены и сужены схемой; выбор страницы только среди своих задач — чужой ключ не отличим от несуществующего; карточка и уведомление читают дело у владельца от имени исполнителя с политикой ментора.
- **data-keeper:** согласен — формат записей не меняется; лежащие кнопки и ссылки трёх уходящих уведомлений разобраны по коду пакета (§ 10); «Принять» лежащего сообщения отвечает «Кнопка устарела.» и заявку не трогает — закреплено Е-6; меню после него — не сверено, на сохранность данных не влияет.

## 14. Сдача

**Статус:** готово. Гейт фазы зелёный. Критерии § 8 выполнены, кроме «D-OS-8 правлен»: по ответу менеджера D-OS-8 не правится.

**Сделано.** Домен: событие `task.task.opened` (`task.events.ts`) — агрегат по флагу `announce`, `openTasks` с `emits` и входом `quiet`, сверка всегда тихо; `listMyTasks.task` и `MyTasksDqs.pageOf`. Потоки: вид `stream.enrollmentRequest`, конверт `EnrollmentRequestTask`, ER `openEnrollmentRequestTask`/`closeEnrollmentRequestTask`, Job `syncStudentTasks` и `StudentRepo.findRequested`. Анкета открывает дело тихо. UI: уведомление `newCase` модуля `tasks` с местом `taskKind` и ссылкой «▶️ К задаче» на `myTasks {kind, key}`; вклад `enrollmentRequestTask`; `notice` у `groupJoinTask` и `groupOutsiderTask`, вариант «📋 Весь список». Три уведомления ушли целиком: описание, код, представление, превью и снимки. e2e переведены, Е-1…Е-8 добавлены. Документы по § 9.

**Отступления (с причиной):**
- `runners/assembly/tests/open-school-app.test.ts` — `syncStudentTasks` добавлен в список заданий: тест сборки перечисляет Job, новый Job — следствие § 5.5.
- `frontend/app/src/task-case-host.test-kit.ts` — загрузчики-заглушки уведомлений `TasksUiModuleDef`: иначе UI-06 «нет загрузчика для newCase» в тестах вкладов.
- `enrollment-requests.scode.ts` — `NO_NAME` экспортирован: тот же «Студент» во вкладе (§ 13, «имя без профиля»), без копии текста (D-OS-20).
- `ENROLLMENT_APPROVE_CONFIRM`, `ENROLLMENT_DECISION_HINTS` вынесены в `streams/shared/enrollment-request-data.ts`: общие у экрана заявки и вклада (D-OS-19 п. 4 «тексты подтверждений общие»).
- Е-5 гоняет сверку явно `world.app.runJob(Stream, SyncStudentTasksJobDef)` после `restart`: в BotWorld планировщика нет.
- Е-4б (чужой ключ) — ссылка `/start` гостя с кодом в 22 знака: короче — открывается главное меню, проверка была бы ложной.
- `streams-group.e2e`: вход в заявку в группу — через напоминание «ждёт 3 дня» (часы мира + `NoticeLingeringRequestsJobDef`), строки «ещё ждёт» подавшему отфильтрованы; в тесте зоны обе заявки поданы сразу. Причина — уведомления-ссылки на заявку больше нет, напоминание — оставшийся вход экрана.
- § 9, `platform/ui/docs/learning.md:39` — не правлено: строка «исключение записано в D-OS-8» стала бы ложной, D-OS-8 не правится; текущая строка («не решено, DISC-OS-58») верна.
- § 9, D-OS-8 — не правлен (ответ менеджера). DISC-OS-58 п. 2 — ушла только заявка в поток, «у трёх» → «у двух уведомлений».
- **Нарушение правила копии:** по ошибке выполнен `git add -N .` — новые файлы фазы (25) помечены в индексе intent-to-add, удаления (13) застейджены; рабочая копия не тронута, чужих файлов в индексе нет. Принято tech-lead без отката (коммитит менеджер).
- `stream-late-enrollment.case.js` — подтверждение «Принять заявку?» → «Да» добавлено: у варианта вклада есть `confirm`, у прежней кнопки уведомления не было.
- **Отказ `UNAUTHORIZED` во вкладах — «дела нет»** (решение tech-lead, вне брифа): `groupJoinTask`, `groupOutsiderTask`, `questionnaireTask` (Ф1) и `enrollmentRequestTask`. Причина: задача организатору без аккаунта открывается громко, «Новое дело» грузит вклад от имени гостя, чтение с `callers: ['user']` отказывает, вклад бросал — в логе `error` «дефект кода уведомления» вместо `warn` «нет собеседника» (регресс `streams-group.e2e`). Теперь уведомление падает на «📋 Новое дело.» и дальше на `warn`; на экране исполнитель всегда пользователь — данных не раскрывает. На каждый вклад — строка `UNAUTHORIZED` в таблице тестов «дела нет» (красные 4 → зелёные); ожидание e2e не менялось.

**Закреплено фактическое (расхождения с ожидаемым):**
- Е-6: «✅ Принять» лежащего сообщения отвечает `OPEN_SCHOOL_BOT_TEXTS.unknownRef` («Эта кнопка устарела. Наберите /start — откроется главное меню.»), главное меню не приходит, новых линий нет, заявка не тронута. spec SC-13 ждёт «и главное меню» — принято как есть (tech-lead), случай — к R-43 agora («устаревшая кнопка» в `dmg-ui`).
- Е-2: причина из пробелов отсекается схемой поля на шаге мастера («Причина отказа не может быть пустой»), UC не вызывается, заявка `requested`.

**Проверки:**
- Гейт `agent-gate` — зелёный (код выхода 0), 31.9 с. До правки вкладов был красный одним тестом (`streams-group.e2e`, организатор без аккаунта) — 5882 pass, 1 fail. Тесты шага после правки: фронтенд streams, questionnaire, tasks — 754 pass; e2e `streams-group` и `tasks` — 32 pass. Подсказка гейта «затронут формат хранения» — `student.json-repo.ts`: добавлено только чтение `findRequested`, формат записей тот же.
- `arch:check` — 0; `tsc` пакетов — чисто; `biome` — чисто после `format`.
- `docs:check`, `docs:links` (2150 файлов), `dmg-core docs --check` (180), `docs:gen:check` (296) — без нарушений.
- Критерии § 8: 4 — 0 строк; 5 — 4 файла `PlugDef.define`, `sockets:` — экран и уведомление (плюс место в `tasks.ui-module.ts`); 7 — 0; 9 — 0.

**Места правки по признаку:** все 5 поисков § 2 повторены. Остались по делу: `tasks-system.md:22` (боль «до» в описании трека), D-OS-8 (не правится), `ui-module.md:25`, `:39` (общий образец уведомления), Е-6 и константы напоминаний `streams-group.e2e` (`REQUEST_LINK` — подпись ссылки напоминания), ссылки других модулей (приглашение, отзывы, `manageStream`, `reviewAlumni`). JSDoc трёх сторис, `student.events.ts`, `task.ar.ts`, `task.module.ts` — правлены.

**Крайние случаи и лишние тесты:** зелёные до кода — Д-5 (сверку сделал тихой Д-3), П-7, Е-8, С-12/С-13, З-5/З-6 — граничные проверки и характеризация. Лишних нет.

**Удалённые тесты:**

| Файл | Тестов | Что защищал | Где теперь |
|---|---|---|---|
| `frontend/streams/logic/src/decide-enrollment-request/enrollment-requested.ncode.test.ts` | 2 | данные и ссылка уведомления о заявке | З-1…З-8 (вклад), Н-1…Н-4 (уведомление и ссылка), Е-1 |
| `frontend/streams/logic/src/student-group/group-join-request.ncode.test.ts` | 5 | имя/ник из профиля, пустой и чужой профиль, ссылка | ветки `GroupApplicant` (без ника, без профиля, чужой профиль) — в `group-join-request-lingering-reminder.ncode.test.ts` (правка после ревью, R1); ссылка и строка — Ф-1, Н-1…Н-4, Е-7 |
| `frontend/streams/logic/src/student-group/student-group-outsider.ncode.test.ts` | 4 | то же для участника без основания | тесты вклада `groupOutsiderTask` (Ф1) + Ф-2, Ф-3, Е-7 |
| `open-school-bot.preview.test.ts` | 14 примеров | превью трёх уведомлений | 5 примеров `newCase` |
| `streams-enroll.e2e.test.ts` | хелпер `mentorLineWith` | вход ссылкой уведомления | вход через карточку потока; тесты сохранены |

**Мутации:** `dmg-core mutate --base bf4dafa7e` по рабочей копии, повтор после правки вкладов — 52 мутанта: убито 51, выжило 0, отсеяно типами 1 (строки в `mutations.md`; первый прогон — 41/40/0/1). Без связанных по имени тестов — Def, контракты, регистрации, test-kit; `EnrollmentRequestTask` добит отдельно с тестами ER и Job — 1 мутант, отсеян типами.

**Сомнения:**
- Вклад заявки читает список заявок потока на каждую карточку и уведомление (§ 13) — оставлено.
- Тексты без голоса (§ 13) — на ревью voice.

**Вопросы менеджеру:** нет — оба закрыты ответом tech-lead (отказ гостя во вкладах — отступление выше; Е-6 — к R-43).

**Хвосты:** voice-ревью новых текстов; D-OS-8 и DISC-OS-58 п. 2 (занятие) — за Нурболатом с ux; `learning.md:39` — после решения по D-OS-8.

### Правки после ревью

По ревью `work/works/2026-12-13-tasks-mentor/reviews/f2-review.md` и решениям tech-lead (2026-12-16); база — `2e1e44425`.

- **R1 (блокировало).** Три ветки общего `GroupApplicant` — «нет ника — только имя», «профиля нет — данные пусты, напоминание уходит», «чужой профиль — имя не берётся» — возвращены в `frontend/streams/logic/src/student-group/group-join-request-lingering-reminder.ncode.test.ts`: класс читает только напоминание «ждёт 3 дня», тест его кода — место поведения, которое видит организатор. Комментарий теста и JSDoc `GroupApplicant` поправлены; строка таблицы удалённых тестов — «где теперь» фактическое. Тесты зелёные сразу — возврат покрытия, не новое поведение.
- **R2.** Заметки «ℹ️ Это дело уже решено.» и «ℹ️ Решать уже не нужно: заявка не найдена.» — один источник `REQUEST_DECIDED_NOTES` (`platform/ui/src/streams/shared/request-decided-data.ts`, по образцу `GROUP_OUTSIDER_NOTES`); вклады `groupJoinTask` и `enrollmentRequestTask` ссылаются на него, копий литералов нет.
- **R3 + V2 (architect).** D-OS-19, контракт вида: п. 3 — чтение дела с политикой исполнителя, точечное или списком (`listEnrollmentRequests`); отказ `ACCESS_DENIED` и `UNAUTHORIZED` (исполнитель без аккаунта на пути уведомления) — «дела нет»; п. 2 — громкий вид даёт `notice`, иначе запасной `title` даёт два значка подряд. Подпись architect, 2026-12-16. Проверено: `notice` есть у всех громких видов (`groupJoinTask`, `groupOutsiderTask`, `enrollmentRequestTask`), анкета тихая — добавлять нечего.
- **R4.** DISC-OS-43, «Сейчас»: вместо ушедшего уведомления — строка «📋 Новое дело: в группе студентов участник без основания: …» (`notice` вклада `groupOutsiderTask`).
- Не делались по решению tech-lead: V1, V3, V4, R5.
- Проверки: тесты шага (фронтенд streams, questionnaire, tasks, `platform/ui`, оболочка бота) — 1582 pass, 0 fail; гейт фазы — зелёный (код 0, 32.3 с); `docs:check`, `docs:links` — без нарушений. Мутации `--base 2e1e44425` — 0 мутантов (кодовые строки правок — Def-тексты и JSDoc); `GroupApplicant` целиком (`--all`) с тестом напоминания — 4 мутанта, убиты все 4.

