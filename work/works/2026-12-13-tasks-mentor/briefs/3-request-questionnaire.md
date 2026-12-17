# Бриф Ф3. Анкета на карточке заявки

> Стадия — проектирование, бриф фазы (`node_modules/dmg-core/docs/product/processes/stages/design.md`, «Бриф фазы»). Вход — [plan.md](../plan.md) (Ф3; § 1 расхождение 12; § 3 «Ответы анкеты», «Контракты между слоями»; § 6 строки об анкете; § 8 «ответы анкеты — после решения заявки»), [spec.md](../spec.md) (SC-1, абзац «Анкета на карточке»; К-1; раздел 6). Образцы — Ф1, Ф2: [1-tasks-service.md](./1-tasks-service.md), [2-new-case-enrollment.md](./2-new-case-enrollment.md) (§ 14 «Сдача»), [reviews/f1-review.md](../reviews/f1-review.md), [reviews/f2-review.md](../reviews/f2-review.md). Формат — штурм одной комнатой, шляпы по очереди: tech-lead домена и прикладного слоя и tech-lead UI (шаги 1–3), test-designer обоих слоёв (шаг 4), security-auditor (триггеры: чтение чужих личных данных, два новых системных чтения), architect (новые чтения между модулями анкет, потоков, желаний), product (что видит ментор и когда), voice (строка на входе анкеты и тексты карточки и экрана). data-keeper не позван: формат записей не меняется (§ 10). Сверено на `0f3c7ce59` (ветка `tasks-mentor`), `dmg-core` `0.24.1`, `dmg-ui` `0.44.0` (`node_modules/*/package.json`). Живые данные не читались. Спайка нет: неизвестные ниже снимаются первыми красными тестами фазы (§ 13, «Риски»).

## 1. Цель и режим

**Цель.** Ментор потока на карточке дела «заявка в поток» видит строку «📝 Анкета курса заполнена» и вариант «📝 Анкета» — только если подавший завершил анкету курса, который включает модуль потока. Вариант открывает ответы человека по вопросам — только чтение, «Назад» возвращает к карточке. Читает ответы только ментор потока, в который подана заявка, и только пока заявка ждёт решения. На входе в анкету курса (приглашение перед первым вопросом) — строка «Ответы увидит ментор потока, когда будет решать твою заявку.».

**Режим** — новое поведение. Сохраняется (К-13): карточка заявки Ф2 без анкеты — тексты, решения, заметки, ряды; экран заявки `enrollmentRequest` (вход «📨 Заявки» карточки потока) — без анкеты; анкета курса — те же вопросы, ответы, итог.

**Истории:** Ержан US-5; **К-1** (анкета) (plan.md, Ф3).

## 2. Границы

**Узлы** (страницы состояния, `docs/state/`):

- домен анкет — `docs/state/open-school/questionnaire/index.md`: агрегат `questionnaire` (новый вопрос «ответы для чтения»), новый UC `getCourseAnswers` (`callers: ['system']`);
- домен потоков — `docs/state/open-school/stream/index.md`: новый UC `getStudent` (`callers: ['system']`); `getStream` — без изменений, новый вызывающий;
- домен желаний — `docs/state/open-school/wish/index.md`: новый UC `getRequestQuestionnaire` (человек, ментор потока), новое правило `WishPolicy`; пул курса — строка о читателе ответов;
- домен курсов — `docs/state/open-school/course/getCoursesIncludingModule.md`: без изменений, новый вызывающий;
- UI `streams` — `docs/state/openSchoolUi/streams/index.md`: вклад `enrollmentRequestTask` (строка, вариант-переход), новая сторис `viewRequestQuestionnaire` с экраном `requestQuestionnaire`;
- UI `questionnaire` — `docs/state/openSchoolUi/questionnaire/index.md`: экран `questionnaire` — без правки кода, строку приносит пул (§ 5.5).

**Файлы.**

| Что | Где |
|---|---|
| чтение ответов (анкеты) | новые `platform/domain/src/questionnaire/questionnaire/uc/get-course-answers.uc.ts`, `platform/domain/src/questionnaire/course-answers.dqs.ts` (+ тест); `questionnaire.ar.ts` (вопрос `answered()`), `questionnaire.types.ts` (`AnsweredQuestionVo`, `CourseAnswersView`); `questionnaire.module.ts`, `contract.ts`, `index.ts`; прикладной — новый `backend/questionnaire/src/questionnaire/uc/get-course-answers.uc.ts` (+ тест), `backend/questionnaire/src/questionnaire.module.ts` |
| чтение записи (потоки) | новые `platform/domain/src/stream/student/uc/get-student.uc.ts`, `backend/stream/src/student/uc/get-student.uc.ts` (+ тест); `stream.module.ts`, `contract.ts`, `index.ts`, `backend/stream/src/stream.module.ts` |
| право ментора (желания) | новые `platform/domain/src/wish/wish/uc/get-request-questionnaire.uc.ts`, `backend/wish/src/wish/uc/get-request-questionnaire.uc.ts` (+ тест); `wish/wish.policy.ts` (+ тест правила), `wish.module.ts`, `contract.ts`, `index.ts`, `backend/wish/src/wish.module.ts` |
| строка на входе | `platform/domain/src/wish/wish/pools/course-pool.ts` (+ `course-pool.test.ts`) |
| вклад | `platform/ui/src/streams/decide-enrollment-request/enrollment-request-task.plug.ts`, `frontend/streams/logic/src/decide-enrollment-request/enrollment-request-task.pcode.ts` (+ тест); новый `platform/ui/src/streams/shared/request-questionnaire-data.ts` (тексты) |
| экран ответов | новые `platform/ui/src/streams/view-request-questionnaire/view-request-questionnaire.story.ts`, `request-questionnaire.screen.ts`; `frontend/streams/logic/src/view-request-questionnaire/request-questionnaire.scode.ts` (+ тест); `frontend/streams/chat/src/view-request-questionnaire/request-questionnaire.view.ts`; `platform/ui/src/streams/streams.ui-module.ts`, `platform/ui/src/index.ts`, `frontend/streams/logic/src/streams-codes.ts`, `frontend/streams/chat/src/streams-chat.views.ts` |
| оболочка | `runners/bot/src/ui/open-school-bot.ui-app.ts` (`stories`), `runners/bot/src/ui/open-school-bot.preview.test.ts` (+ `.snap`); сборка — `runners/assembly/tests/open-school-app.test.ts`, если перечисляет UC (**не сверено**) |
| e2e | `runners/bot/tests/e2e/tasks.e2e.test.ts`, `runners/bot/tests/e2e/wish-questionnaire.e2e.test.ts` |

**Вне фазы:** экран заявки `enrollmentRequest` (вход «📨 Заявки» карточки потока) — анкеты там нет (К-13; кандидат — § 13, «Вопросы»); администратор анкету подавшего не читает (spec: «Видит только ментор потока»); прежние ответы как основа новой анкеты (DISC-OS-50); пометка вопросов пулов `sensitive` (§ 10); правило «поток модуля — только в составе курса» (DISC-OS-37); решения заявки и их правила — без изменений (Ф2); строка «📝 Анкета курса заполнена» в «📋 Новое дело» — нет (уведомление берёт `notice`).

**Поиск по признаку** (описанное поведение: «ответы анкеты читает только респондент или админ», «владелец не читает ответы», «экрана чужих ответов нет», «вариант-переход ведёт только к делу-пути», «прочий сбой чтения вклада — дефект», «поток курса», «приглашение анкеты»), на `0f3c7ce59`:

```bash
git grep -n -i -E "не читает ответы|читают только|ответы (анкеты )?(видит|читает)|экрана чужих ответов|Перехода на экран владельца нет|Прочий сбой чтения|Выход:\*\* .getRespondentView|приглашени[ея] (стандартной )?анкет|whyText|Зачем анкета|поток[аи]? курса|getCoursesIncludingModule" -- docs/decisions.md docs/product platform/ui/docs platform/domain/docs docs/roadmap/discussion.md docs/roadmap/debt ':!docs/state'
git grep -n -i -E "ответ[ыа]? анкет|чужих ответов|респондент или администратор|анкет[ауы]? (курса )?.{0,30}ментор|ментор.{0,40}анкет|только заполнение|ownerInfo" -- docs platform/ui/docs platform/domain/docs ':!docs/state' ':!docs/roadmap/archive' ':!docs/research'
git grep -n -E "ownerInfo|canAccess|canListFor" -- platform/domain/src/questionnaire platform/domain/src/wish ':!*.test.ts'
```

Найдено (вне `docs/state`):

- концепция домена анкет — `platform/domain/docs/questionnaire.md:11` (§ 1: «владелец … не читает ответы по ходу — только события»), `:58` (§ 7 «Выход»: `getRespondentView`, `getQuestionnaire`; «Перед первой пометкой вопроса — пересмотреть ограничения»);
- концепция домена желаний — `platform/domain/docs/wish.md:50` (§ 5: курс включает модуль потока — то же правило, что здесь), `:66` (§ 7: «желание не читает ответы по ходу»);
- концепция UI задач — `platform/ui/docs/tasks.md:29` (§ 4: «Перехода на экран владельца нет… Дело-путь из нескольких шагов — переход»), `:40` (§ 5: «Прочий сбой чтения у владельца — дефект»);
- обсуждение DISC-OS-37 — `docs/roadmap/discussion.md:202`, `:204` («два определения „потока курса“», третье — у желания);
- концепция домена потоков — `platform/domain/docs/stream.md:134` (§ 10, «поток курса» для авторства — не затронут);
- долг C-DEBT-113 — `docs/roadmap/debt/code.md:147` (анкета желания по форме `ownerInfo`; триггер — второй владелец — не срабатывает, § 4);
- комментарии кода: `questionnaire.policy.ts` (JSDoc «читает и меняет анкету её респондент или администратор» — верен, новое чтение идёт мимо политики анкет системой), `questionnaire.state.ts:66` (описание `ownerInfo`: «известный ключ — `courseId` (выборка анкет по курсу, курс дела…)» — дополнить «чтение ответов анкеты курса»).

## 3. Было → станет

| Где | Было | Станет |
|---|---|---|
| ответы анкеты курса | читают респондент (`getRespondentView` — текущий вопрос) и администратор (`getQuestionnaire`), `questionnaire.policy.ts:58`; системных чтений нет | + системное `getCourseAnswers {respondentId, courseIds}` — последняя завершённая обычная анкета этих курсов, ответы по вопросам (§ 5.1) |
| запись студента по id | только своя (`getStudentInStream`, `get-student-in-stream.uc.ts:17`) или прогресс | + системное `getStudent {studentId}` → `{ student? }` (§ 5.2) |
| право ментора на анкету | нет | `getRequestQuestionnaire {studentId}` у желаний: ментор потока записи, запись — заявка; поток — из записи; отказ — до чтения анкет и курсов (§ 5.3) |
| карточка заявки (вклад) | «📨 … просится…», «Поток уже идёт…», решения | + строка «📝 Анкета курса заполнена» и вариант «📝 Анкета — откроются ответы человека по вопросам» — только при завершённой анкете (§ 5.4) |
| ответы на экране | нет экрана чужих ответов (spec SC-1) | сторис `streams` «Анкета подавшего», экран `requestQuestionnaire {studentId}`, «Назад» беседы — к карточке (§ 5.6) |
| приглашение анкеты курса | «📋 Анкета» и `inviteText` пула | + абзац `whyText`: «Ответы увидит ментор потока, когда будет решать твою заявку.» — у всех анкет курсов, начатых после выпуска (§ 5.5) |

## 4. Что уже есть

- **Системное чтение-факт** — `getCoursesIncludingModule` (`callers: ['system']`, `allowAll`, `platform/domain/src/course/course/uc/get-courses-including-module.uc.ts:21`–`:22`); «записи нет — пусто, не ошибка» — `getStudentInStream` (`get-student-in-stream.uc.ts:6`–`:8`).
- **Правило выбора курса** — то же, что реализация желания: курсы желаний человека, которые курс признал включающими модуль потока (`FulfillWishErDef.calls`, `platform/domain/src/wish/wish/er/fulfill-wish.er.ts:21`; `platform/domain/docs/wish.md` § 5). Второго правила «курс потока» не заводим.
- **Ответы с подписями** — `QuestionnaireAr.respondentView()` уже переводит коды в подписи и вид вопроса (`questionnaire.ar.ts:268`); запись ответа: выбор — коды через запятую (`:400`), текст — `answerCode: 'text'` и `answerText` (`:395`), уточнение «Другое» — `answerText` у выбора (`:523`); ответы — только на маршруте (`retainOnRoute`, `:403`).
- **Выборка анкет респондента** — `QuestionnaireRepo.findByRespondent(userId, { status, kind, courseId })` (`backend/questionnaire/src/questionnaire/questionnaire.repo.ts:32`); желания человека — `WishRepo.findByUser` (`backend/wish/src/wish/wish.repo.ts:16`).
- **Policy на простом контексте** — `QuestionnairesCtx` (`questionnaire.policy.ts:13`); категория «заявка ждёт» — одна точка знания `outcomeCategory()` (`student.ar.ts:321`), в выходе — `outcome.category`.
- **Строка целиком из данных вклада** — `courseLine` (`platform/ui/src/questionnaire/fill-questionnaire/questionnaire-task.plug.ts:57`, код — `frontend/questionnaire/logic/src/fill-questionnaire/questionnaire-task.pcode.ts:81`): пустая после подстановки строка выбрасывается (`node_modules/dmg-ui/packages/core/src/manifest/plug-show.ts:67`; нет значения — пусто, `node_modules/dmg-ui/packages/core/src/manifest/def-text.ts:31`).
- **Скрытый вариант** — ответ `hidden` карты `availability` убирает вариант из показа вместе со строкой «что будет» (`plug-show.ts:88`; карта кода вклада — `node_modules/dmg-ui/docs/guides/service-module.md` § 3).
- **Переход варианта и возврат** — «📋 Весь список» → сторис из одного экрана без исходов, возврат «Назад» беседы (`platform/ui/src/streams/review-outsiders/review-outsiders.story.ts:5`–`:9`, e2e `tasks.e2e.test.ts:941`); «👤 Профиль» → «Назад» — та же карточка (`tasks.e2e.test.ts:321`).
- **Сведения вклада со сбоем без отказа** — имя: отказ `getUsersByIds` → «Студент» (`enrollment-request-task.pcode.ts`, `NO_NAME` — `frontend/streams/logic/src/decide-enrollment-request/enrollment-requests.scode.ts:31`); курс: отказ `getCourse` → без курса (`questionnaire-task.pcode.ts:74`–`:75`).
- **Приглашение анкеты** печатает `whyText` абзацем (`frontend/questionnaire/chat/src/shared/questionnaire-text.ts:48`); открывают его с `intro: true` карточка курса и экран желания (`frontend/courses/logic/src/browse-courses/course-card.scode.ts:83`, `frontend/courses/logic/src/wish-course/course-wish.scode.ts:40`); пулы курсов своего `whyText` не задают (оба пула `course.json` — разбор `python3 -I` по ключам, на `0f3c7ce59`).
- **Тесты UC с чужими фасадами** — `StubFacade` по Def домена (`backend/wish/src/wish/uc/create-course-wish.uc.test.ts:46`–`:75`); вклад — `TaskCaseHost` (`frontend/app/src/task-case-host.test-kit.ts`); e2e — `openCard(POOL_CARD)` и `requestActive` (`tasks.e2e.test.ts:268`, `:658`): «Тест. Курс» (`dddddddd-…`, пул из трёх вопросов) включает модуль `a0a0…` «JS Core — Поток 2» (`runners/bot/tests/worlds/core-education.ts:409`–`:415`, `:490`–`:496`, `:231`).
- **Вызов чужого модуля в `load`** — по D-58: только ответ, нужный Policy, с `// biome-ignore lint/plugin: <что из ответа нужно Policy>` (API-07, `node_modules/dmg-core/docs/reference/rules.md:158`; плагин `node_modules/dmg-core/biome-plugins/api-07-no-call-in-load.grit`). В проекте — впервые (`this.call` в `load` UC — ни одного, разбор `backend/*/src/**/uc/*.ts` на `0f3c7ce59`).
- **Чего не создаём заново:** второго правила «курс потока» (то же, что реализация), второго перевода кодов в подписи (агрегат анкеты), второго текста «Студент», новой связи модулей (`dependsOn` желаний уже содержит курсы, анкеты, потоки — `bunx dmg-core show open-school/wish`).
- **Долг по узлам** (`git grep -n -E "^### " -- docs/roadmap/debt docs/roadmap/discussion.md` по анкетам, желаниям, заявкам): C-DEBT-113 — новое чтение тоже узнаёт анкету курса по `ownerInfo.courseId`; триггер (второй владелец с `courseId`) не срабатывает — запись без правки. DISC-OS-37 — четвёртое определение «курса потока» (анкета подавшего) — строка в «Сейчас» (§ 9). DISC-OS-27 — строка о читателе идёт пулом курса, Лайкерт её не получит — не затронут.

## 5. Контракты

### 5.1. Анкеты — `getCourseAnswers` (система)

```
AnsweredQuestionVo = v.object({
  question: строка 'Текст вопроса',
  choices: v.array(строка) 'Подписи выбранных вариантов в порядке выбора; у текстового вопроса пусто',
  text: v.optional(строка) 'Уточнение «Другое» к выбору или ответ на текстовый вопрос',
})
CourseAnswersView = v.object({
  questionnaireId: F.uuid('анкеты'),
  courseId: F.uuid('курса анкеты'),
  completedAt: F.timestamp('завершения анкеты'),
  answers: v.array(AnsweredQuestionVo) 'Ответы по вопросам маршрута в порядке пула',
})

GetCourseAnswersUcDef = UseCaseDef.define({
  name: 'getCourseAnswers', label: 'Ответы анкеты курса',
  description: 'Ответы человека по вопросам последней завершённой анкеты одного из курсов — для модуля-владельца, который сам решил право читающего.',
  type: 'query', aggregate: QuestionnaireArDef,
  callers: ['system'], policy: allowAll,
  input: v.object({ respondentId: F.uuid('респондента'), courseIds: v.pipe(v.array(F.uuid('курса')), v.minLength(1), …) }),
  output: v.object({ questionnaire: v.optional(CourseAnswersView) }),
  errors: [],
})
```

- **Выбор** — `findByRespondent(respondentId, { status: 'completed', kind: 'standard' })`, затем `CourseAnswersDqs` (`platform/domain/src/questionnaire/course-answers.dqs.ts`): `ownerInfo.courseId` ∈ `courseIds` (тот же известный ключ, что у выборки по курсу — `questionnaire.state.ts:66`), из подходящих — поздняя по `completedAt`. Нет — `{}`.
- **Ответы** — вопрос агрегата `QuestionnaireAr.answered(): AnsweredQuestionVo[]` (рядом с `respondentView`): по вопросам пула в порядке показа — только те, у кого есть ответ (ответы и так на маршруте); выбор — `answerCode.split(',')` → подписи вариантов пула; `answerText` — в `text`; текстовый вопрос — `choices: []`, `text`. Лайкерт сюда не доходит (`kind: 'standard'` в выборке).
- **Статусы:** только `completed`. Начатая (`in_progress`) и прерванная (`abandoned`) — «анкеты нет» (spec SC-1: «не заполнял или прервал — строки и кнопки нет»); `invited` у обычной не бывает.
- **Метки** — без `F.sensitive` (§ 10, «Доступ»).
- Модуль анкет курсов не толкует: какие курсы — решает вызывающий.

### 5.2. Потоки — `getStudent` (система)

```
GetStudentUcDef = UseCaseDef.define({
  name: 'getStudent', label: 'Запись студента',
  description: 'Запись студента в потоке по идентификатору — для соседних модулей; записи нет — пусто.',
  type: 'query', aggregate: StudentArDef,
  callers: ['system'], policy: allowAll,
  input: v.object({ studentId: F.uuid('записи студента') }),
  output: v.object({ student: v.optional(StudentView) }),
  errors: [],
})
```

- Реализация — `students.findById(studentId)?.view()`. Поток — `getStream` (уже `callers: ['user', 'guest', 'system']`, `get-stream.uc.ts:20`): `mentorId`, `moduleId` — в `StreamView` (`stream.state.ts:39`–`:40`).
- Почему не одно «чтение заявки для соседа»: запись по id — общее чтение для соседей (план § 3, «Контракты»), поток уже читается системой; узкое чтение под один UC — второе место того же знания.

### 5.3. Желания — `getRequestQuestionnaire` (ментор)

```
GetRequestQuestionnaireUcDef = UseCaseDef.define({
  name: 'getRequestQuestionnaire', label: 'Анкета подавшего заявку',
  description: 'Ответы анкеты курса человека, который просится в идущий поток: курс — из желаний человека, включающий модуль потока, анкета — последняя завершённая. Читает ментор потока, пока заявка ждёт решения.',
  type: 'query', aggregate: WishArDef,
  callers: ['user'], visible: true,
  policy: WishPolicy.rules.canReadRequestQuestionnaire,
  calls: [GetStudentUcDef, GetStreamUcDef, GetCoursesIncludingModuleUcDef, GetCourseAnswersUcDef],
  input: v.object({ studentId: F.uuid('записи-заявки') }),
  output: v.object({
    userId: F.uuid('подавшего заявку'),
    questionnaire: v.optional(CourseAnswersView),   // схема — из контракта анкет, не копия
  }),
  errors: [],
})
```

**Вход — только `studentId`.** Потока во входе нет: поток и подавший — из записи (план § 3; security-auditor плана). «Свой поток в адресе, чужая запись» не выражается входом вовсе.

**Порядок шагов** (D-58):

1. `load` — контекст Policy, два чужих вызова с подавлением API-07 и причиной:
   - `getStudent { studentId }` — `// biome-ignore lint/plugin: API-07: поток и статус записи нужны Policy — право ментора этой заявки`;
   - запись есть → `getStream { streamId }` — `// biome-ignore lint/plugin: API-07: ментор потока нужен Policy`;
   - контекст — `{ request?: { userId, streamId, moduleId, mentorId, pending: student.outcome.category === 'requested' } }`. Записи нет или `StreamErrors.NOT_FOUND` — `request` нет (отказ Policy, а не `NOT_FOUND`: существование записи не различимо). Прочий отказ вызова — ответ UC как есть.
2. **Policy** — правило `canReadRequestQuestionnaire` (`wish.policy.ts`): `ctx.request !== undefined && ctx.request.pending && ctx.request.mentorId === subject.uuid`; `denyMessage` — «Анкету подавшего видит ментор потока, пока заявка ждёт решения.». Отказ — `ACCESS_DENIED` одинаковый для: записи нет, потока нет, не ментор (другой ментор, подавший, студент потока, администратор), заявка решена (принята, отклонена). Ни желания, ни курс, ни анкеты до отказа не читаются.
3. `fetch` (после права):
   - кандидаты — `wishes.findByUser(userId)`: курсы всех желаний на курс, **в любом статусе**, без повторов. Почему любой статус: анкету курса запускает только желание (`bunx dmg-core who-calls open-school/questionnaire/startQuestionnaire` — один вызывающий, `createCourseWish`), удаления желаний нет (`WishRepo` — только чтения и запись, `backend/wish/src/wish/wish.repo.ts`), значит курсы всех желаний покрывают курсы всех анкет; статус желания о заполненности анкеты не говорит (отменённое после подтверждения — анкета завершена);
   - кандидатов нет → без вызовов, анкеты нет;
   - `getCoursesIncludingModule { moduleId, courseIds }` → совпавшие; пусто → анкеты нет;
   - `getCourseAnswers { respondentId: userId, courseIds: совпавшие }`.
4. `execute` → `{ userId, questionnaire? }`. Отказ курсов или анкет — ответ UC как есть.

**Правило выбора анкеты** (решение брифа; «Решено без человека»): курсы желаний человека на курс (любой статус), которые модуль курсов признал включающими модуль потока; из завершённых обычных анкет этих курсов — поздняя по моменту завершения. Несколько курсов включают модуль («Тест. Курс» и «JS основы» в мире `core-education`) — показывается одна анкета, курс назван на экране. Начатая и прерванная — нет.

### 5.4. Вклад `enrollmentRequestTask` — строка и вариант

**Def** (`enrollment-request-task.plug.ts`):

- `reads` += `GetRequestQuestionnaireUcDef`;
- `data` += `questionnaire: F.boolean('Подавший завершил анкету курса — есть вариант «📝 Анкета»')`, `questionnaireLine: v.pipe(v.string(), v.description('Строка «📝 Анкета курса заполнена»; анкеты нет — пусто, строки нет'))`;
- `texts.lines` — `['Поток уже идёт — без твоего решения человек ждёт.', '{questionnaireLine}']` (образец `courseLine`);
- вариант `questionnaire` — последним, после решений:

| Поле | Значение |
|---|---|
| `label` | «📝 Анкета» |
| `description` | «Открывает ответы человека на анкету курса — только чтение; «Назад» возвращает к карточке.» |
| `hint` | «Прочитать ответы анкеты курса» |
| `effect` | «откроются ответы человека по вопросам» |
| `to` | `[RequestQuestionnaireScreenDef]` — `start` сторис `viewRequestQuestionnaire` своего модуля (UI-03) |

Тексты строки — `REQUEST_QUESTIONNAIRE_TEXTS` в `platform/ui/src/streams/shared/request-questionnaire-data.ts` (один источник для вклада и экрана, D-OS-20): `line: '📝 Анкета курса заполнена'`, заголовки экрана § 5.6.

**Код** (`enrollment-request-task.pcode.ts`):

| Шаг `load` | Итог |
|---|---|
| прежний путь Ф2 до показа (список, поток, имя) | без изменений; «дела нет» и броски — прежние, анкета не читается |
| `host === 'notification'` | анкета не читается: `questionnaire: false`, `questionnaireLine: ''` (строка и варианты уведомлению не нужны) |
| `host === 'screen'`: `read(GetRequestQuestionnaireUcDef, { studentId })` ок и `questionnaire` есть | `questionnaire: true`, `questionnaireLine: REQUEST_QUESTIONNAIRE_TEXTS.line` |
| ок без `questionnaire` | `false`, `''` |
| любой отказ (`ACCESS_DENIED` — заявку решили между чтениями; сбой курсов или анкет) | `false`, `''` — **карточка заявки остаётся**, отказа экрана нет |

- `availability.questionnaire` — `data.questionnaire ? Availability.yes() : Availability.hidden()`.
- `go.questionnaire` — `RequestQuestionnaireScreenDef.at({ studentId: data.studentId })`.
- **Почему отказ чтения анкеты не роняет карточку.** Анкета — сведения рядом с делом, а не дело: «дела нет» и бросок по D-OS-19 п. 3 — про чтение самого дела; отказ сведений — показ без них (образец — имя «Студент»). Правка текста D-OS-19 — § 9.
- **Ряды кнопок** карточки — правило сервиса (варианты вклада первым рядом, R1 Ф1, `frontend/tasks/chat/src/view-my-tasks/my-tasks.view.ts:142`): `[[✅ Принять, ❌ Отклонить, 📝 Анкета], [👤 Профиль], [↩️ Главное меню]]`; без анкеты — прежние ряды Ф2. Отступление от макета spec SC-1 (`[👤 Профиль] [📝 Анкета]`) — § 13, «Решено без человека».

Карточка в беседе:

```
📋 Мои задачи · 1 из 1

📨 Гость просится в поток «JS Core — Поток 2»
Поток уже идёт — без твоего решения человек ждёт.
📝 Анкета курса заполнена

👤 Кто: Гость
⏳ Ждёт: с сегодня

✅ Принять — начнёт учиться с первого шага и получит сообщение
❌ Отклонить — напишешь причину, человек её получит
📝 Анкета — откроются ответы человека по вопросам

[✅ Принять] [❌ Отклонить] [📝 Анкета]
[👤 Профиль]
[↩️ Главное меню]
```

Строка анкеты стоит под сведениями вклада, до «👤 Кто:» — порядок сервиса (тексты вклада, затем «о ком»), в макете spec она ниже «⏳ Ждёт» — § 13.

### 5.5. Строка на входе анкеты курса

- Где показывается (сверено по коду): приглашение обычной анкеты — состояние экрана `questionnaire` с `intro: true` (`questionnaire-text.ts:41`–`:48`: «📋 Анкета», `inviteText`, абзац `whyText`); открывают его «🎓 Хочу пройти курс» карточки курса и экрана желания (`course-card.scode.ts:83`, `course-wish.scode.ts:40`). Обычную анкету запускает только желание на курс — приглашение обычной анкеты и есть вход в анкету курса. «▶️ Продолжить анкету» (экран желания, дело «Моих задач», напоминания) идёт на текущий вопрос, без приглашения — строки там нет: «на входе».
- **Чья строка — желаний.** Правило «кто читает ответы анкеты курса» живёт у желаний (§ 5.3), обещание — рядом: `findCoursePool` (`platform/domain/src/wish/wish/pools/course-pool.ts:18`) отдаёт пул курса с `whyText: COURSE_QUESTIONNAIRE_READERS` = «Ответы увидит ментор потока, когда будет решать твою заявку.». Пулы с строкой собираются **один раз** при загрузке модуля: `wish.ar.test.ts:36` сравнивает пул `toBe`. Свой `whyText` пулам курсов не задаётся (JSDoc `course-pool.ts`): строка — правило, а не содержание курса.
- Код UI анкет не меняется; анкеты, начатые до выпуска, строки не получат (пул копируется в запись — `platform/domain/docs/questionnaire.md` § 2) — их приглашение уже пройдено.
- Почему не экран анкеты: модуль анкет о владельце не знает (`getRespondentView` без `ownerInfo`, `get-respondent-view.uc.ts`), строка про ментора потока легла бы в общий экран и Лайкерту (DISC-OS-27); почему не карточка курса: «Хочу» у курса без пула анкеты не открывает, строка обещала бы анкету, которой нет.

### 5.6. Экран ответов — UI `streams`

Почему `streams`, а не UI `questionnaire` (spec SC-1 называл его): переход варианта вклада — только на `start` сторис модуля вклада (UI-03, `node_modules/dmg-ui/docs/reference/rules.md:21`; план § 1, расхождение 4).

```
ViewRequestQuestionnaireStoryDef = StoryDef.define({
  name: 'viewRequestQuestionnaire', label: 'Анкета подавшего заявку',
  description: 'Ментор потока читает ответы анкеты курса человека, который просится в идущий поток: только чтение, пока заявка ждёт решения.',
  hint: 'Прочитай ответы анкеты, прежде чем решать заявку',
  callers: ['user'],
  goal: 'чтобы решить заявку в поток, зная, чего человек ждёт от курса',
  start: RequestQuestionnaireScreenDef, screens: [RequestQuestionnaireScreenDef], outcomes: {},
})   // JSDoc: вход — вариант «📝 Анкета» карточки заявки; один экран, выходов и связей нет — возврат «Назад» беседы

RequestQuestionnaireScreenDef = ScreenDef.define({
  name: 'requestQuestionnaire', label: '📝 Анкета',
  params: v.strictObject({ studentId: F.uuid('записи-заявки') }),
  reads: [GetRequestQuestionnaireUcDef, GetUsersByIdsUcDef, GetCourseUcDef],
  data: v.variant('state', [
    { state: 'shown', name, courseTitle?, completedAt, answers: v.array(AnsweredQuestionVo) },
    { state: 'none', name },
    { state: 'closed' },
  ]),
  actions: {},
  examples: { shown, long, none, closed },
})
```

**Код** (`request-questionnaire.scode.ts`): `getRequestQuestionnaire { studentId }` → ок с анкетой — имя (`getUsersByIds`; нет профиля или отказ — `NO_NAME` «Студент», как вклад), курс (`getCourse`; отказ — без названия) → `shown`; ок без анкеты → `none`; `ACCESS_DENIED` → `closed`; прочий отказ — ошибка экрана (как у прочих экранов).

**Представление** (`request-questionnaire.view.ts`), тексты — `REQUEST_QUESTIONNAIRE_TEXTS`:

```
📝 Анкета курса «Тест. Курс (v2.0) - #1! …»        ← жирным; курса нет — «📝 Анкета курса»
Гость · заполнена 16 дек.                           ← дата в зоне места, как «⏳ Ждёт»

1. Какой у тебя опыт?
Новичок

2. Опиши свою цель. Что хочешь достичь?
«Хочу освоить профессию»

3. Как удобнее учиться?
Вечером; Выходные
                                                    ← уточнение «Другое»: «Инстаграм; Другое — «в чате школы»»
[Назад]
```

- выбор — подписи через «; » (подписи пулов содержат запятые: «Онлайн: я живу в другом городе, а так бы выбрал офлайн»); `text` у выбора — « — «…»» после подписей; текстовый вопрос — «…» в кавычках;
- `none` — «📝 Анкета курса не заполнена.»; `closed` — «ℹ️ Анкета не видна: её показывают ментору потока, пока заявка ждёт решения.» — одна фраза на любую причину отказа, без «решена» и «чужая» (§ 10);
- «Назад» — автокнопка беседы: верх пути — «Мои задачи» на той же странице со свежими данными (D-UI-96; образец — `review-outsiders.story.ts:5`–`:9`);
- текст длиннее 4096 знаков режет страж мессенджера с «…» (`node_modules/dmg-ui/docs/guides/telegram.md:59`) — пример `long` в превью; ответ на текстовый вопрос не ограничен доменом (`questionnaire-engine.ts:143`).

### 5.7. Регистрация и генератор

```bash
bunx dmg-core gen uc questionnaire.questionnaire get-course-answers --write
bunx dmg-core gen uc stream.student get-student --write
bunx dmg-core gen uc wish.wish get-request-questionnaire --write
bun run gen story streams view-request-questionnaire request-questionnaire --write
```

Формы — `node_modules/dmg-core/docs/reference/gen.md:28` (UC: пара домен + прикладной, тест; заготовка «загрузка по id» правится под чтение), `node_modules/dmg-ui/docs/guides/gen-kinds.md:53`. Регистрация: паспорта и карты модулей (`questionnaireMap`, `streamMap`, `wishMap`), `contract.ts` и `index.ts` трёх модулей; UI — `StreamsUiModuleDef.stories`, `platform/ui/src/index.ts`, `streamsCodes` (`CodeLoader.screen`), `streams-chat.views.ts`, `stories` в `open-school-bot.ui-app.ts`.

### 5.8. Новая форма для потребителей

Новых форм объявления нет (новые UC — обычные Def; вход вклада — прежний). Таблица отказов — для входа человека:

| Неверный вход | Итог | Где ловится |
|---|---|---|
| `studentId` не uuid (адрес экрана, вход UC) | адрес не разобран / `INPUT_VALIDATION` | схема — тест не пишется |
| `studentId` чужой заявки, решённой, несуществующей | `ACCESS_DENIED` → экран `closed` | Ж-4, Э-3 |
| `courseIds` пустой (системный вызов) | `INPUT_VALIDATION` — вызывающий не зовёт без кандидатов | Ж-3 (вызова нет) |

## 6. Сохраняемое поведение

Эталон — код на `0f3c7ce59` и его тесты:

1. Карточка заявки без анкеты — тексты, решения, заметки, ряды `[[✅ Принять, ❌ Отклонить], [👤 Профиль], [↩️ Главное меню]]` (Е-1 Ф2, `tasks.e2e.test.ts`).
2. «📋 Новое дело» о заявке — та же строка `notice`, без анкеты.
3. Экран заявки `enrollmentRequest`, решения и перехваты.
4. Анкета курса: вопросы, ответы, итог; приглашение — тот же `inviteText` (e2e `wish-questionnaire.e2e.test.ts:170` — `toContain`).
5. Права анкет: `getRespondentView`, `getQuestionnaire`, `getQuestionnairesByUser` — без изменений.

## 7. Случаи

**Порядок работы.** Домен — по одному, красный → зелёный на каждый случай: анкеты (А-*), потоки (П-*), желания (Ж-*). UI — пачкой, как Ф1, Ф2: 1) базовая линия — `bun test runners/bot/tests/e2e/tasks.e2e.test.ts` и `wish-questionnaire.e2e.test.ts` зелёные; 2) красные Е-9…Е-11, З-9…З-14, Э-1…Э-4; 3) код; 4) снимки, документы.

### Домен анкет

- А-1 (Ar, `questionnaire.ar.test.ts`). `answered()`: один выбор — подпись; несколько — подписи в порядке кодов записи; выбор «Другое» с уточнением — подписи и `text`; текстовый вопрос — `choices: []`, `text`; порядок — порядок пула, вопросы без ответа (вне маршрута) не попадают.
- А-2 (DQS, `course-answers.dqs.test.ts`). Из анкет: завершённая курса из списка — она; две завершённые разных курсов списка — поздняя по `completedAt`; курс не из списка — нет; без `courseId` в `ownerInfo` (Лайкерт `module_completed`) — нет; пусто — нет.
- А-3 (UC, `backend/questionnaire/src/questionnaire/uc/get-course-answers.uc.test.ts`). Завершённая анкета респондента по курсу из входа → `questionnaire` с `courseId`, `completedAt`, `answers` (проводка А-1); начатая, прерванная, Лайкерт, чужой респондент → `{}` (`test.each`) — фильтр выборки `status`/`kind` и респондент.

### Домен потоков

- П-1 (UC, `backend/stream/src/student/uc/get-student.uc.test.ts`). Запись есть — `student` с `streamId`, `userId`, `outcome.category`; нет — `{}`.

### Домен желаний

- Ж-1 (Policy, `wish.policy.test.ts`; TST-02). `canReadRequestQuestionnaire`: ментор потока, заявка ждёт — разрешено; отказ (`test.each`): другой ментор, подавший, другой студент потока, администратор, заявка решена (`pending: false`), контекста записи нет.
- Ж-2 (UC, `backend/wish/src/wish/uc/get-request-questionnaire.uc.test.ts`, `StubFacade` потоков, курсов, анкет). Ментор, заявка ждёт, желание на курс X (включает модуль) → выход `{ userId, questionnaire }`; вызовы по порядку: `getStudent {studentId}`, `getStream {streamId записи}`, `getCoursesIncludingModule {moduleId потока, courseIds: [X]}`, `getCourseAnswers {respondentId: userId записи, courseIds: совпавшие}`; у всех `person` — ментор.
- Ж-3 (тот же файл). Кандидаты: желания на курс подавшего в статусах `confirmed`, `cancelled`, `fulfilled`, `abandoned` — все курсы, без повторов; желания на модуль и желания других людей — нет. Желаний на курс нет → курсы и анкеты не зовутся, `questionnaire` нет; курсы ответили пусто → анкеты не зовутся, `questionnaire` нет.
- Ж-4 (тот же файл; **отказ до чтения ответов**). `ACCESS_DENIED` (`test.each`): ментор другого потока (запись потока B, вызывающий — ментор A: поток — из записи), подавший сам, заявка принята, отклонена, записи нет (`getStudent` → `{}`), потока нет (`getStream` → `StreamErrors.NOT_FOUND`) — в каждом курсы и анкеты не получили ни одного вызова, желания не прочитаны.
- Ж-5 (тот же файл). Прочий отказ `getStudent`, `getStream`, `getCoursesIncludingModule`, `getCourseAnswers` → ответ UC с тем же кодом (`test.each`).
- Ж-6 (`course-pool.test.ts`). Пул каждого курса из `course.json` — `whyText` = `COURSE_QUESTIONNAIRE_READERS`; повторный вызов — тот же объект.

### Код UI

*Вклад — `TaskCaseHost` (`enrollment-request-task.pcode.test.ts`), дополнение тестов Ф2.*

- З-9. Анкета есть → `texts.lines` с «📝 Анкета курса заполнена», вариант «📝 Анкета» с «что будет»; чтение — `getRequestQuestionnaire { studentId }` после списка.
- З-10. Анкеты нет → строки нет, варианта нет (ряд решений — два).
- З-11. Отказ чтения анкеты (`ACCESS_DENIED`, `SERVER_INTERNAL`; `test.each`) → карточка есть, строки и варианта нет, броска нет.
- З-12. «📝 Анкета» → адрес `requestQuestionnaire { studentId }`, UC не вызван.
- З-13. Хозяин `notification` (прямой вызов `load` кода вклада со стабом чтений) → `getRequestQuestionnaire` не зовётся.
- З-14. «Дела нет» (З-5, З-6 Ф2) → `getRequestQuestionnaire` не зовётся (дополнение ожиданий прежних строк таблицы).

*Код экрана — `request-questionnaire.scode.test.ts`.*

- Э-1. Анкета есть → `shown`: имя, название курса, `completedAt`, ответы как есть.
- Э-2. Отказ `getCourse` → без названия; нет профиля и отказ `getUsersByIds` (`test.each`) → «Студент».
- Э-3. Анкеты нет → `none`; `ACCESS_DENIED` → `closed`; прочий отказ → ошибка экрана.
- Э-4 (представление, только то, чего снимок не различает): разделитель «; » между подписями и « — «…»» у уточнения.

*Снимки* — превью бота: новые примеры `requestQuestionnaire` (`shown` — все виды ответа и опасное название курса; `long` — длинный текстовый ответ; `none`; `closed`). Карточки вклада в превью не видны (Ф1 § 11) — держат З-9…З-12 и Е-9. Ревьюер читает diff `.snap`.

### e2e

- **Е-9. Анкета → заявка → карточка → «📝 Анкета» → «Назад»** (`tasks.e2e.test.ts`, мир по умолчанию: гость 1001, ментор 1004). Гость: `openCard('Тест. Курс')` → «🎓 Хочу пройти курс» → «▶️ Начать анкету» → три ответа до «✅ Анкета завершена» (выбор, текст, несколько) → `requestActive` (поток «JS Core — Поток 2», модуль курса) → ментору «📋 Новое дело» → «▶️ К задаче» → карточка: «📝 Анкета курса заполнена», строка «📝 Анкета — откроются ответы человека по вопросам», **ряды** `[[✅ Принять, ❌ Отклонить, 📝 Анкета], [👤 Профиль], [↩️ Главное меню]]` (`rowsOf`, урок R1 Ф1) → «📝 Анкета» → экран: «📝 Анкета курса «Тест. Курс…»», «Гость», три вопроса с ответами гостя; кнопки — только «Назад» → «Назад» → та же карточка («📋 Мои задачи · 1 из 1», «📨 Гость просится…», те же ряды).
- **Е-10. Без анкеты** — ряды Е-1 Ф2 прежние (`toEqual` по рядам уже исключает «📝 Анкета»); добавить: текст карточки не содержит «📝 Анкета курса заполнена».
- **Е-11. Строка на входе** (`wish-questionnaire.e2e.test.ts`, `expectInvitation`): приглашение содержит «Ответы увидит ментор потока, когда будет решать твою заявку.».

**Не проверяем повторно:** объявленный допуск — `callers: ['system']` у `getCourseAnswers` и `getStudent`, `callers: ['user']` у `getRequestQuestionnaire` (гость — `UNAUTHORIZED` до UC), `visible` — держит снимок состояния (TST-09, `node_modules/dmg-core/docs/reference/rules.md:182`; `node_modules/dmg-core/docs/guides/layer-access.md` § 6); схемы входа и параметров; «скрытый вариант не в показе» и «пустая строка выброшена» — пакет; переход только на `start` (UI-03) — граф; права и правила решений заявки — Ф2; прерванная и начатая анкета — А-3 (до UI доходит только «анкеты нет» — З-10).

**Пересмотр тестов** (TST-08): тесты вклада `enrollment-request-task.pcode.test.ts` — дополняются (З-14 правит ожидания З-5, З-6 без ослабления); `course-pool.test.ts`, `wish.ar.test.ts:36` — без правки при сборке пулов один раз; прочие тесты модулей анкет, потоков, желаний — без изменений. Удалений нет; удалится что-то — таблица в сдаче.

## 8. Критерии приёмки фазы

Ожидаемые итоги «было» — на `0f3c7ce59`.

1. `bun run check` — зелёный.
2. Тесты домена А-1…А-3, П-1, Ж-1…Ж-6 — зелёные; **отказ до чтения ответов** — Ж-4: на каждый отказ фасады курсов и анкет без вызовов.
3. `bun test runners/bot/tests/e2e/tasks.e2e.test.ts runners/bot/tests/e2e/wish-questionnaire.e2e.test.ts` — зелёные, в том числе Е-9…Е-11.
4. Системные чтения человеку закрыты объявлением: `git grep -n "callers: \['system'\]" -- platform/domain/src/questionnaire/questionnaire/uc/get-course-answers.uc.ts platform/domain/src/stream/student/uc/get-student.uc.ts` — 2 строки (было: файлов нет); страницы состояния новых UC — «система» (`bun run docs:gen:check`). Уточнение плана (тест «человек напрямую — отказ» → объявление, TST-09) — § 13.
5. Новых связей модулей нет: `git diff 0f3c7ce59 -- 'platform/domain/src/*/*.module.ts' | grep -c "^[-+].*ModuleDef,$"` — 0 (строки `dependsOn` оканчиваются на `ModuleDef,`, новые UC — на `UcDef,`); `bunx dmg-core show open-school/wish` — «Зависит от» 4, `open-school/questionnaire` — 2 (было: 4 и 2); `bun run arch:check` — 0.
6. Ответы анкеты UI читает только через право ментора: `git grep -n "GetCourseAnswersUcDef\|GetStudentUcDef" -- platform/ui frontend` — пусто.
7. Чужой вызов в `load` — только с причиной: `git grep -n "biome-ignore lint/plugin: API-07" -- backend/wish/src/wish/uc/get-request-questionnaire.uc.ts` — 2 строки; в остальном `backend` — 0.
8. `git grep -l "PlugDef.define" -- platform` — 4 файла (без нового вклада); `git grep -n "viewRequestQuestionnaire" -- runners/bot/src/ui/open-school-bot.ui-app.ts platform/ui/src/streams/streams.ui-module.ts` — по строке.
9. `bun run docs:check`, `bunx dmg-core docs --check`, `bun run docs:gen:check` — зелёные.
10. Правила фазы: API-07, D-58, MAN-05, MAN-14, TST-02, TST-09, UI-01, UI-03, UI-07, UI-08, UI-12, UI-44, UI-46, D-OS-19, D-OS-20.

## 9. Документы

Места — тем же поиском, что в § 2. Факт «кто и когда читает ответы анкеты курса» живёт в `platform/domain/docs/wish.md` (новый раздел), остальные — ссылкой.

| Документ | Что |
|---|---|
| `platform/domain/docs/wish.md` | новый § «Анкета курса — ментору заявки»: правило выбора (§ 5.3, «то же, что реализация — § 5»), право — ментор потока записи, пока заявка ждёт; поток — из записи; отказ до чтения; строка о читателе — `whyText` пула (§ 5.5); анкеты, завершённые до выпуска, тоже видны; § 7 `:66` — «желание читает завершённые ответы анкеты курса системным `getCourseAnswers` — для ментора заявки; по ходу — нет»; `stream` — системные `getStudent`, `getStream` |
| `platform/domain/docs/questionnaire.md` | § 1 `:11` — «владелец не читает ответы по ходу; завершённые ответы анкеты курса читает системным `getCourseAnswers`, право читающего решает он»; § 7 `:58` «Выход» — `getCourseAnswers` (система) отдаёт ответы открыто, подписями; «Перед первой пометкой» — и этот выход |
| `platform/domain/docs/stream.md` | § 7 — `getStudent`: системное чтение записи по id для соседей (желания — право ментора на анкету подавшего) |
| `platform/ui/docs/streams.md` | § 4 `:34` — «вход только … с карточки дела»: `viewRequestQuestionnaire` — переход «📝 Анкета» с карточки заявки; § 6 `tasks` — вклад заявки читает анкету подавшего у желаний; анкета на экране заявки `enrollmentRequest` — нет |
| `platform/ui/docs/tasks.md` | § 4 `:29` — третий род варианта: сведения сверх карточки — переход на просмотр и «Назад» к карточке («📝 Анкета»); § 5 `:40` — сведения рядом с делом (анкета подавшего) не дают «дела нет»: их отказ — карточка без них |
| `platform/ui/docs/questionnaire.md` | § 2 — приглашение несёт `whyText` пула; у анкеты курса это строка о читателе ответов (`platform/domain/docs/wish.md` — ссылка в документе UI: `../../domain/docs/wish.md`) |
| `platform/ui/docs/courses.md` | § 3 — «Хочу» открывает приглашение, в нём — кто увидит ответы (ссылка на wish.md) |
| `docs/decisions.md`, D-OS-19 | architect: контракт вида п. 3 — «сведения рядом с делом (анкета подавшего у заявки) — отдельные чтения вклада: их отказ не „дела нет“ и не дефект, показ без них»; «Цена» — «сбой чтения одного вклада» уточнить «чтения дела»; подпись — «architect (сведения рядом с делом, Т3 Ф3), 2026-12-…» |
| `docs/roadmap/discussion.md`, DISC-OS-37 | «Сейчас» `:204` — четвёртое определение: анкета подавшего заявку — курсы желаний, включающие модуль потока (`getCoursesIncludingModule`, как реализация) |
| `questionnaire.state.ts:66` (описание `ownerInfo`) | + «чтение ответов анкеты курса» в перечне употреблений `courseId` |
| `docs/state/` | `bun run docs:gen` |
| `docs/roadmap/debt/code.md`, C-DEBT-113 | не затронут: триггер — второй владелец с `courseId` — не срабатывает |
| `docs/product/about/voice.md` | не затронут: новых родов ситуации нет; образцы — по ревью voice |

## 10. Данные и доступ

**Данные.** Триггер data-keeper не сработал: состояние агрегатов не меняется (новые UC — чтения; `whyText` — существующее необязательное поле пула, `question.ts`, копируется в новые анкеты), снимков бесед на уходящих экранах нет. Новые анкеты курса несут `whyText` в `questionPool` записи — откат: прежний код поле читает и показывает (схема та же). Сколько анкет курса завершено до выпуска — **не сверено** (живые данные): все они станут видны ментору при заявке (§ 13, «Решено без человека»).

**Доступ** (security-auditor). Триггеры: чтение чужих личных данных (ответы анкеты), два новых системных чтения, новый вход человека (адрес экрана).

| Что открыто | Сценарий злоупотребления | Чем грозит | Вероятность | Чем закрыто |
|---|---|---|---|---|
| `getRequestQuestionnaire` — ответы другого человека | ментор чужого потока, студент, администратор или подавший подставляет `studentId` (ссылка `/start`, лежащая кнопка) | личные ответы уходят не тому | средняя: id в адресе | Policy — ментор потока **записи**, пока она «заявка»; поток и подавший — из записи, во входе их нет; отказ — до вызова желаний, курсов и анкет (Ж-4); отказ один (`ACCESS_DENIED`) на «записи нет», «не ментор», «решена» — существование записи и анкеты не различимо; экран — одна фраза на любой отказ |
| ментор после решения | читает ответы принятого или отклонённого | ответы дольше, чем обещано строкой входа | средняя | Policy — `pending`; spec, раздел 6: «после решения — не видны» |
| `getCourseAnswers` (анкеты) | человек зовёт напрямую (бот, CLI), минуя право желаний | ответы любого человека | низкая | `callers: ['system']` — `UNAUTHORIZED` до UC (`node_modules/dmg-core/docs/reference/caller.md` § 2 п. 1); респондент и курсы приходят от желаний: респондент — из записи, курсы — его желания ∩ ответ курсов |
| `getStudent` (потоки) | человек читает чужую запись по id | ход учёбы чужого | низкая | `callers: ['system']`; запись наружу желания не отдают — только `userId` подавшего, которого ментор и так видит на карточке |
| вклад на уведомлении | ответы читаются на пути «📋 Новое дело» | лишнее чтение личного там, где его не показывают | — | на `host: 'notification'` анкета не читается (З-13) |
| экран — данные в беседе | ответы в снимке беседы ментора (`data/conversations/`) | внутреннее хранилище | низкая | допустимо: `F.sensitive` скрывает от внешнего контура, не от внутренних хранилищ (D-124 `dmg-core`); в адресе экрана только `studentId` |

- **Метка чувствительности** (сверено): ответы — по флагу вопроса пула (`AnswerVo` с веткой `sensitive`, `questionnaire.state.ts:48`, D-OS-16); ни один вопрос пулов не помечен (`platform/domain/docs/questionnaire.md` § 7; разбор `course.json` — `sens= None` у всех); экран анкеты держит ответ открытым осознанно («без метки — ответ открыт во внутренних логах», `questionnaire.screen.ts`, действие `write`). Чувствительность решает product: ответы анкеты курса — не чувствительные (ценности, § 3 «Исключение — чувствительные данные»; D-OS-10 «открыто по умолчанию»); ограничение — **кто** читает (ментор заявки), а не скрытие. Выход новых чтений — без `F.sensitive`: результат query в логе операций — только размер (`node_modules/dmg-core/docs/reference/oplog.md` § 1, `result`). Появится помеченный вопрос — пересмотр по § 7 `questionnaire.md` (строка добавляется, § 9).
- **След:** чтение ответов — запись лога операций `getRequestQuestionnaire` с `subjectId` ментора и вложенные `getCourseAnswers` с `person` (`caller.md` § 1, `toLog`).

## 11. Не покрыто платформой

- **Ряд кнопки варианта.** Вклад не выбирает ряд своей кнопки — раскладку делает представление сервиса (`service-module.md` § 6). Макет spec ставит «📝 Анкета» рядом с «👤 Профиль»; правило сервиса — варианты первым рядом. Не пробел платформы: решено правилом проекта (§ 13); кандидата заявки нет.
- **Условная строка вклада** — тексты без условий; обход пакетным поведением «пустая строка выброшена» (образец `courseLine`) — не пробел.
- Прочего нет: место, вклад, переход, `availability`, `host` — в `dmg-ui` 0.44.0 (`service-module.md` § 3–4).

## 12. Комнаты

**Одна комната реализации, Opus** (план, Ф3). Почему не две: доменная часть — три чтения и правило, без UI не проверяется сквозь (главный критерий — Е-9 от анкеты гостя до «Назад» ментора); контракты между слоями названы здесь (§ 5.3, § 5.4).

**Ритм:** домен — по одному (А-1…А-3 → П-1 → Ж-1…Ж-6), затем UI пачкой (§ 7, «Порядок работы»). Файлы — все из § 2. Правка D-OS-19 — architect той же комнатой после кода. Ревью — отдельной комнатой: reviewer, security-auditor (чтение чужих данных, первый `this.call` в `load` в проекте), voice (тексты § 5.4–5.6).

## 13. Риски, решения, вопросы, вердикты

### Риски

- **Порядок реакций** — событий фаза не добавляет; анкета завершается записью UC до ответа человеку, заявку он подаёт позже — карточка видит завершённую анкету. Анкету, завершённую при открытой карточке, ментор увидит при следующем показе.
- **Первый `this.call` в `load` в проекте** — плагин API-07 должен принять подавление в форме D-58 (`// biome-ignore lint/plugin: …`); не сверено прогоном — первый красный шаг Ж-2 и `bun run check` его снимают; отказ — вопрос tech-lead до обхода.
- **«Назад» после перехода варианта** — возврат на ту же карточку со свежими данными по D-UI-96 и образцам (`tasks.e2e.test.ts:321`); прогоном для варианта-перехода с возвратом не сверено — Е-9 первым красным UI.
- **Длинные ответы** — экран больше 4096 знаков обрезается стражем с «…» (`warn`): ментор не увидит хвост длинного ответа. Ответ анкеты курса — одно-два текстовых поля; приемлемо, пример `long`.
- **Сбой чтения анкеты на карточке тих** — строки нет, сообщения ментору нет, лога вклада нет (у кода вклада логгера нет — **не сверено**); след — запись лога операций UC с отказом.
- **Нагрузка** — карточка заявки на экране делает ещё одно чтение с четырьмя вложенными (запись, поток, курсы, анкеты), выборка анкет — разбор файла респондента целиком (`questionnaire.json-repo.ts:52`); при десятках заявок у ментора — приемлемо.
- **Тексты без голоса** — «📝 Анкета курса заполнена» и строка входа — из spec; «что будет» варианта, заголовок и строки `none`, `closed` экрана — voice на ревью.

### Решено без человека

| Вопрос | Выбранное | Как переиграть |
|---|---|---|
| правило выбора анкеты (tech-lead, product) | курсы желаний человека на курс в любом статусе ∩ курсы, включающие модуль потока; из завершённых обычных анкет — поздняя | дёшево: фильтр статусов желаний в `fetch` |
| анкета при отменённом после подтверждения желании (product) | видна: анкета заполнена, человек просится в поток модуля курса | дёшево: исключить `cancelled` |
| анкеты, завершённые до выпуска (product; D-OS-10) | видны: ответы давались школе («чтобы мы могли понять…» — `inviteText` пула), открыто по умолчанию; строку входа эти люди не видели — сообщить в саммари фазы | дёшево: порог `completedAt` ≥ дня выпуска в `CourseAnswersDqs` |
| начатая анкета (product) | не видна, строки нет (spec: «Анкета курса заполнена») | дёшево |
| завершённая, затем новая начата и прервана (ревью Ф3, R1; менеджер) | видна последняя завершённая, с датой заполнения: ответы человек школе дал; spec «прервал — строки нет» говорит о единственной анкете | дёшево: в `CourseAnswersDqs` — анкета позже завершённой отменяет её |
| право — у желаний (план § 3) | UC желаний, контекст Policy — два системных чтения в `load` с подавлением API-07 | средне: системное чтение заявки с ментором у потоков — одно вместо двух |
| чтение записи — общее `getStudent`, поток — прежний `getStream` | так | дёшево |
| отказ — один `ACCESS_DENIED` и на «записи нет» | контекст без записи → отказ Policy, а не `NOT_FOUND` | дёшево |
| отказ чтения анкеты у вклада | карточка без строки и варианта, без броска | дёшево |
| на уведомлении анкета не читается | `host` в `load` вклада | дёшево |
| экран — в `streams`, не в `questionnaire` (spec SC-1 называл UI анкет) | UI-03: переход варианта — только в сторис модуля вклада | — |
| ряды кнопок (ux, ui) | правило сервиса: `[✅ Принять, ❌ Отклонить, 📝 Анкета]`, `[👤 Профиль]`; макет spec ставил «📝 Анкета» к «👤 Профиль». Правило «переходы — к Профилю» испортило бы карточку анкеты, где переход — главное действие | средне: правило рядов сервиса |
| место строки «📝 Анкета курса заполнена» | под сведениями вклада, до «👤 Кто:» — порядок сервиса; в макете — ниже «⏳ Ждёт» | средне: порядок сервиса |
| строка входа — `whyText` пула от желаний | `findCoursePool` | дёшево: строка в экране анкеты по курсу владельца |
| чувствительность ответов (product, security-auditor) | без `F.sensitive`; ограничение — кто читает | дёшево: метка в выходе |

### Вопросы

- **Менеджеру: уточнения плана** (внести в план § 3, «Контракты между слоями», Ф3): `getCourseAnswersOf {respondentId, courseId}` → `getCourseAnswers {respondentId, courseIds}` — пакет курсов: выбор поздней анкеты — у анкет, которые знают `completedAt`; системное чтение записи — `getStudent`; поток — прежним `getStream`; критерий Ф3 «системные чтения человеком напрямую — отказ» и «гость — отказ» — объявлением `callers` и снимком состояния, не тестом (TST-09), критерий 4 § 8.
- **Менеджеру → в саммари Нурболату (не блокирует):** анкеты курса, завершённые до выпуска, тоже станут видны ментору при заявке, хотя строки «Ответы увидит ментор…» эти люди не видели. Рекомендация — видны (ответы давались школе, данные открыты по умолчанию — D-OS-10); иначе — только завершённые после выпуска, переиграть дёшево.
- **Менеджеру (кандидат в очередь, product/ux):** «📝 Анкета» на экране заявки `enrollmentRequest` («📨 Заявки» карточки потока) — ментор, решающий заявку оттуда, анкету не видит; spec называет только карточку дела.
- Человеку напрямую — нет.

**Ответы менеджера (2026-12-16):**
- Уточнения плана — внесены: план § 3 «Ответы анкеты» (`getCourseAnswers {respondentId, courseIds}`, `getStudent`, поток — `getStream`, правило курса), критерий Ф3 (`callers` — объявлением и снимком, TST-09).
- Анкеты до выпуска — переданы координатору в саммари Нурболату; до ответа — как в «Решено без человека» (видны).
- «📝 Анкета» на экране `enrollmentRequest` — кандидат в журнале работы, в Ф3 не входит.
- Подавление API-07 в `load` — форма D-58 (платформенное решение, не обход); ревью проверяет: в `load` только два чтения контекста, ошибка чтения записи не подменяет отказ права.

### Вердикты

- **tech-lead (домен и прикладной слой):** согласен — три чтения ложатся без новых связей: системные у владельцев данных (анкеты — ответы с подписями вопросом агрегата и выбором DQS, потоки — запись), право — у желаний, где уже есть связи с потоками, курсами и анкетами; правило курса — то же, что реализация желания; Policy на контексте `load` — единственный путь D-58, подавление с причиной. Замечание — уточнения плана (имена, `courseIds`) → менеджеру.
- **tech-lead (UI):** согласен — вклад получает строку слотом `courseLine` и вариант-переход со скрытием через `availability`; экран — сторис `streams` из одного экрана с «Назад» беседы по образцу `reviewOutsiders`; анкета на уведомлении не читается. Замечание — ряды и место строки расходятся с макетом spec по правилу сервиса → записано в «Решено без человека».
- **test-designer (домен):** согласен — критерий «отказ до чтения ответов» разложен на Policy (Ж-1, TST-02) и UC с пустыми фасадами (Ж-4); правило выбора — DQS (А-2) и кандидаты (Ж-3); формы ответов — Ar (А-1); объявленный допуск не тестируется (TST-09) — критерий 4 командой.
- **test-designer (UI):** замечание — «Назад» после варианта-перехода и подавление API-07 прогоном не сверены → Е-9 и Ж-2 первыми красными; ряды карточки — `rowsOf` в Е-9 (урок R1 Ф1), отказ чтения сведений — З-11 (урок Ф2: отказы вклада — по коду). Остальное согласен.
- **security-auditor:** согласен — ответы читает только ментор потока записи, пока заявка ждёт; поток и подавший из записи, во входе только `studentId`; отказ до чужих вызовов и одинаковый на любую причину — оракула «есть ли анкета», «есть ли запись» нет; системные чтения закрыты `callers`; след — лог операций с ментором. Замечание — первый `this.call` в `load` в проекте → ревью фазы проверяет, что в `load` только два чтения контекста и ничего сверх.
- **architect:** согласен — новых связей модулей нет (`dependsOn` трёх модулей прежние, критерий 5); `streams` UI читает контракт желаний — связь UI, не домена; рост — одно чтение с четырьмя вложенными на карточку заявки, приемлемо. Замечание — D-OS-19 п. 3 говорит только о чтении дела; сведения рядом с делом — правка текста architect (§ 9).
- **product (основатель):** согласен — ментор видит то, что человек сам рассказал школе о себе, ровно тогда, когда решает пускать ли его (КР-14 «решать, видя человека»); после решения — нет; прерванное и начатое не показываем. Замечание — анкеты до выпуска видны без строки входа → в саммари Нурболату (рекомендация — видны).
- **voice (Асель):** согласен — строка входа «Ответы увидит ментор потока, когда будет решать твою заявку.» — из spec, на «ты», правда о том, кто и когда видит; «📝 Анкета курса заполнена» — факт; «что будет» — «откроются ответы человека по вопросам» без рода; `closed` — одна фраза о правиле, без «чужая»/«решена», не обещает больше кода. Замечание — заголовок, «· заполнена <дата>», разделители ответов, `none` → проверка на ревью фазы по снимкам.

## 14. Сдача


**Статус:** готово. Гейт фазы зелёный (`agent-gate`, код 0, 32.3 с). Критерии § 8 выполнены; отступления — ниже.

**Сделано.** Домен анкет: вопрос агрегата `answered()` (подписи по маршруту в порядке пула) и `courseAnswers()` (завершённая анкета с `ownerInfo.courseId` → `CourseAnswersView`), `CourseAnswersDqs.latest(courseIds)`, UC `getCourseAnswers` (`callers: ['system']`, выборка `completed` + `standard`). Потоки: UC `getStudent` (`callers: ['system']`). Желания: правило `WishPolicy.rules.canReadRequestQuestionnaire` (`isRequestMentor`), `WishSelectionDqs.courseIds(userId)`, UC `getRequestQuestionnaire` — `load` с двумя чтениями контекста (`getStudent`, `getStream`) под `// biome-ignore lint/plugin: API-07: …`, отказ Policy до чтения желаний, курсов и анкет; пул курса несёт `whyText` = `COURSE_QUESTIONNAIRE_READERS`. UI: вклад `enrollmentRequestTask` — `reads` += анкета, слот строки `{questionnaireLine}`, вариант-переход «📝 Анкета» (скрыт через `availability`, `Visible.when`), на `host: 'notification'` анкета не читается, отказ чтения анкеты — карточка без строки и варианта; тексты — `REQUEST_QUESTIONNAIRE_TEXTS`; сторис `viewRequestQuestionnaire` с экраном `requestQuestionnaire` (`shown`/`none`/`closed`), код экрана и представление; регистрация в модуле, наборе кода, представлениях и `stories` бота; 4 примера в превью. Документы — по § 9.

**Первые красные.** Ж-2: красный на заготовке генератора; подавление API-07 плагин принимает — без комментариев `bunx biome check` даёт 2 диагностики API-07, с комментариями — 0 (сверено прогоном). Е-9: тесты UI писались до кода (З-9…З-14, Э-1…Э-4 — красные), e2e запущен после кода и зелёный сразу; что Е-9 держит переход, сверено обратно — без `ViewRequestQuestionnaireStoryDef` в `stories` бота Е-9 красный, регистрация возвращена. «Назад» после варианта-перехода возвращает ту же карточку («📋 Мои задачи · 1 из 1», те же ряды) — как в брифе, обхода нет.

**Отступления (с причиной):**
- **Контекст Policy — `category`, а не `pending`.** `RequestQuestionnaireCtx.request.category` — категория исхода записи (`StudentView['outcome']['category']`); сравнение `=== 'requested'` — в правиле домена, а не в `load` UC (API-01). Ж-1: «заявка решена» — две строки, `in_progress` (принята) и `declined` (отклонена).
- **Кандидаты-курсы — в домене.** «Курсы желаний на курс, любой статус, без повторов, свои» — метод `WishSelectionDqs.courseIds(userId)`, а не код `fetch` (API-01). Случаи Ж-3 про статусы, повторы, желания на модуль и чужие желания — в `wish-selection.dqs.test.ts` (уровень-владелец), в тесте UC — проводка: желаний нет → курсы и анкеты не зовутся; курсы пусто → анкеты не зовутся; анкеты нет → только `userId`.
- **Ar: кроме `answered()` — `courseAnswers()`.** DQS state не читает: курс и момент завершения отдаёт агрегат. Страж «не завершена» живёт в Ar — в А-2 добавлен случай «незавершённая анкета курса из списка — нет».
- **Мёртвая ветка в `fetch`.** Контекст Policy с необязательной записью; после права запись есть, но тип это не сужает. Ветка `request === undefined` возвращает тот же `ACCESS_DENIED` с текстами правила `WishPolicy` (бросок требовал бы второго подавления). `fetch` отдаёт готовый ответ (`answer`), `execute` — его.
- **Пример `long` — в лимите сообщения.** `open-school-bot-views.test.ts` (CH-01) не пропускает пример длиннее 4096: длинный ответ сокращён (около 3,9 тыс. знаков), обрезка стражем снимком не показывается (поведение пакета). В `long` нет названия курса — снимок держит заголовок «📝 Анкета курса» без названия (выживший мутант, см. «Мутации»).
- **Вопросы в примерах экрана — не из пула e2e.** Иначе литералы Е-9 совпали бы со снимком (D-OS-22).
- **Е-9, конец анкеты гостя** — проверка кнопки «🎓 К курсу», а не текста «✅ Анкета завершена»: текст есть в снимке (D-OS-22, `arch:check`).
- **`none` в беседе** — жирная строка «📝 Анкета курса не заполнена.» и имя под ней: в данных `none` есть `name`, бриф дал только строку. На ревью voice.
- **З-10 слит с З-1:** мир теста вклада по умолчанию — без анкеты, З-1 проверяет показ целиком (одна строка, два варианта, чтение анкеты по `studentId`).
- **Нумерация `wish.md`:** новый § 7 сдвинул «Границы» и «Куда растёт» на § 8, § 9; ссылки поправлены — `platform/ui/docs/courses.md` (2), `docs/roadmap/debt/code.md` (C-DEBT-115).

**Проверки:**
- Гейт `agent-gate` — зелёный, 32.3 с (первый прогон красный: D-OS-22 в Е-9 и CH-01 примера `long`; оба исправлены, см. выше).
- `bun run docs:check` — код 0; `bun run docs:links` — код 0; `docs:gen:check` — в гейте, зелёный.
- Шаги: домен анкет, потоков, желаний — 433 pass; вклад заявки — 28 pass; экран — 7 pass; представление — 1 pass; e2e `tasks` + `wish-questionnaire` — 28 pass (Е-9…Е-11 в том числе); превью и сборка представлений бота — 502 pass.
- Критерии § 8: 2 — Ж-4 на каждый отказ: фасады курсов и анкет без вызовов, желания не читаются; 4 — 2 строки (`git grep --untracked`, файлы новые), страницы состояния — «система»; 5 — 0, «Зависит от» у `wish` 4, у `questionnaire` 2, `arch:check` — 0; 6 — пусто; 7 — 2 строки в UC, в остальном `backend` — 0; 8 — 4 файла `PlugDef.define`, `ViewRequestQuestionnaireStoryDef` — в `open-school-bot.ui-app.ts` и `streams.ui-module.ts` (у команды брифа `viewRequestQuestionnaire` с маленькой буквы этих файлов нет — там имя Def); 9 — зелёные.
- Подсказка гейта «затронут формат хранения» — `questionnaire.state.ts`: изменено только описание `ownerInfo` (§ 9), схема та же.

**Места правки по признаку:** оба поиска § 2 повторены (`git grep --untracked`). Правлены: `questionnaire.md` § 1, § 7; `wish.md` (новый § 7, «Границы»); `stream.md` § 7; `platform/ui/docs/tasks.md` § 4, § 5; `streams.md` § 4, § 6; `platform/ui/docs/questionnaire.md` § 2; `courses.md` § 3; D-OS-19 п. 3 и «Цена» (подпись architect, 2026-12-16); DISC-OS-37 (четвёртое определение); описание `ownerInfo` в `questionnaire.state.ts`. Оставлены: `questionnaire.policy.ts` (JSDoc верен — новое чтение идёт мимо политики анкет), C-DEBT-113 (триггер не сработал), `stream.md:135` (поток курса для авторства), DISC-OS-50 (§ 2 «Вне фазы»). Копии того же описания `ownerInfo` в `questionnaire.events.ts`, входах `start-questionnaire.uc.ts` и `send-likert-invite.uc.ts` не правлены — бриф назвал только state; кандидат ниже.

**Крайние случаи и лишние тесты:** зелёные до кода — только по совпадению на заготовках генератора: Ж-5 (4 случая `SERVER_INTERNAL`) — `load` заготовки UC бросал, и Э-3 «прочий отказ» — заготовка кода экрана бросала; после кода оба проверяют свою ветку (Ж-5 — каждый вызов по отдельности). Лишних нет: декларации (`callers`, `visible`) не тестировались (TST-09).

**Удалённые тесты:** нет.

**Мутации** (`work/works/2026-12-13-tasks-mentor/mutations.md`): `--base e3867f2f3` — 27 мутантов, убито 20, выжило 0, отсеяно 7 (новые файлы не в индексе — по базе не видны); новые файлы кода `--all` — 43: убито 35, выжило 4, отсеяно 4. Выжившие:

| Место | Замена | По делу или шум |
|---|---|---|
| `request-questionnaire.view.ts:50`, `:52` | заголовок с курсом / без | шум: держит снимок превью (`shown` — с курсом, `long` — без), он не связанный тест файла |
| `request-questionnaire.view.ts:61` | номер и вопрос → `''` | шум: держат снимки `shown`, `long` |
| `course-answers.dqs.ts:26` | `>` → `>=` | шум: при равном `completedAt` порядок не задан |

**Сомнения:**
- Мёртвая ветка `fetch` (выше): мешает — Policy не сужает тип контекста для `fetch`/`execute`; альтернатива — сужение в пакете (`load` → `checkPolicy` → типизированный контекст) или правило «контекст без записи» отдельным типом; выгода — нет ветки «для типа», цена — заявка `dmg-core`.
- Карточка заявки на экране делает ещё одно чтение с четырьмя вложенными (§ 13, «Нагрузка») — оставлено.
- Тексты экрана (заголовок, «· заполнена <дата>», `none`, разделители) — на ревью voice.

**Чего не хватает в платформе:** сужения типа контекста Policy для шагов после права (см. «Сомнения») — описание для менеджера, `node_modules` не правились.

**Кандидаты:** описание `ownerInfo` в трёх копиях (события, входы `startQuestionnaire`, `sendLikertInvite`) — одно место знания; «📝 Анкета» на экране `enrollmentRequest` (уже в журнале).

**Хвосты:** путь «вход → оглавление → лист» хватил; искал по коду только API тестовых средств `dmg-ui` (`ReadStub`, `movedTo`, `Availability`) — нашёл в `node_modules/dmg-ui/packages/core/testing/` и тестах проекта.

### Правки после ревью

По ревью `work/works/2026-12-13-tasks-mentor/reviews/f3-review.md` и указаниям менеджера; база — `6aacd29ec`. R1 и V1 не трогались (решение менеджера).

- **S1.** Ж-1, строка «администратор» (`platform/domain/src/wish/wish/wish.policy.test.ts`): субъект — `userSubject({ uuid, roles: ['ADMIN'] })`, как в `questionnaire.policy.test.ts`; строки таблицы отказов несут субъекта, а не `uuid`. Сверено обратно: правило, временно пускающее `isAdmin()`, даёт красный ровно на этой строке (9 pass, 1 fail); правило возвращено, 10 pass.
- **R2.** Э-4 удалён (`frontend/streams/chat/src/view-request-questionnaire/request-questionnaire.view.test.ts`): разделитель «; » на подписи с запятой и « — «…»» у «Другое» показывает снимок `shown` — текстом владеет снимок (`node_modules/dmg-ui/docs/reference/testing.md` § 1, Б-20).

  | Что защищал | Где покрыто |
  |---|---|
  | «; » между подписями выбора, « — «…»» у уточнения | снимок `requestQuestionnaire shown` (`runners/bot/src/ui/__snapshots__/open-school-bot.preview.test.ts.snap`) |

- **V2.** `none` — как у `shown`: «**📝 Анкета курса**», ниже «<Имя> · не заполнена» (`REQUEST_QUESTIONNAIRE_TEXTS.none` = «не заполнена», `request-questionnaire.view.ts`). Контракт § 5.6 («📝 Анкета курса не заполнена.») этим заменён.
- **V3.** `closed` — «ℹ️ Анкета видна ментору потока, пока заявка ждёт решения.» (`request-questionnaire-data.ts`).
- Снимки: diff — только примеры `none` и `closed`, ровно по V2 и V3.
- Проверки: гейт фазы — зелёный (код 0, 32.9 с); `docs:check`, `docs:links` — код 0.
