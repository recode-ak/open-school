# Бриф Ф1. «Мои задачи» на сервисном модуле

> Стадия — проектирование, бриф фазы (`node_modules/dmg-core/docs/product/processes/stages/design.md`, «Бриф фазы»). Вход — [plan.md](../plan.md) (Ф1; § 1 расхождения 1, 2, 6; § 3 «UI», «Контракты между слоями»; § 5), [spec.md](../spec.md) (§ 0, § 3 «Шаблон карточки дела»). Формат — штурм одной комнатой: tech-lead UI (шаги 1–3), test-designer UI (шаг 4), architect (контракт места, правка D-OS-19), data-keeper (снимки бесед и ссылки на `myTasks`). security-auditor не зван: нового вызывающего, нового чтения и внешнего входа нет — вклады зовут те же UC с теми же политиками от имени того же человека (`canDecide` — `platform/domain/src/stream/group-participant/uc/get-group-join-request.uc.ts:22`). Сверено на `78c082a0a` (ветка `tasks-mentor`), `dmg-ui` `0.43.0`, `dmg-core` `0.24.1` (`node_modules/*/package.json`). Базовая линия — гейт работы зелёный на `911f9a9ed` (журнал работы, 2026-12-15: 5833 pass).

## 1. Цель и режим

**Цель.** Три готовых дела — заявка в группу студентов и участник без основания (UI `streams`), начатая анкета (UI `questionnaire`) — показываются **вкладами** в место `taskKind` UI-модуля `tasks`. Экран `myTasks` больше не знает видов: нет `DECIDABLE`, `KINDS`, карточек видов и параметров адреса `decided*`. Решения, исходы и UC прежние; у вариантов — строка «что будет» (тексты — spec § 3); строки итога — заметки `done`/`catches` вариантов. Договор места — сразу полный (под Ф2–Ф6 и место на уведомлении «Новое дело» в Ф2). D-DEBT-46 гасится целиком.

**Режим** — поведение сохраняется (плюс строки «что будет» и перечисленные в § 3 «Было → станет» правки текста). Сначала характеризация (§ 7), затем правки; каждый шаг оставляет гейт шага зелёным.

**Истории:** служебная; приближает Алексей US-1 (plan.md, Ф1).

## 2. Границы

**Узлы** (страницы состояния):

- экран `openSchoolUi/tasks/myTasks` — `docs/state/openSchoolUi/tasks/myTasks.md`; сторис `viewMyTasks`, модуль — `docs/state/openSchoolUi/tasks/index.md`;
- экран `openSchoolUi/streams/groupOutsiders` — `docs/state/openSchoolUi/streams/groupOutsiders.md` (только заметки «уже решено» по коду — критерий снятия D-DEBT-46);
- модуль UI `questionnaire` — `docs/state/openSchoolUi/questionnaire/index.md` (новый вклад, экран анкеты не меняется);
- новые узлы графа: место `taskKind`, вклады `groupJoinTask`, `groupOutsiderTask`, `questionnaireTask` и их варианты.

**Файлы.**

| Что | Где |
|---|---|
| место | новый `platform/ui/src/tasks/shared/task-kind.socket.ts` |
| экран, сторис, модуль сервиса | `platform/ui/src/tasks/view-my-tasks/my-tasks.screen.ts`, `view-my-tasks.story.ts`, `platform/ui/src/tasks/tasks.ui-module.ts` |
| код сервиса | `frontend/tasks/logic/src/view-my-tasks/my-tasks.scode.ts`, `my-tasks.types.ts`; уходят `join-request-card.ts`, `outsider-card.ts`, `questionnaire-card.ts`; тест-киты `tasks-test-set.test-kit.ts`, `tasks-world.test-kit.ts` |
| представление сервиса | `frontend/tasks/chat/src/view-my-tasks/my-tasks.view.ts`; `frontend/tasks/chat/package.json` (снимаются зависимости `@o-scl/fe-courses-chat`, `fe-questionnaire-chat`, `fe-streams-chat`) |
| вклады потоков | новые `platform/ui/src/streams/decide-group-join/group-join-task.plug.ts`, `platform/ui/src/streams/review-outsiders/group-outsider-task.plug.ts`; код — `frontend/streams/logic/src/decide-group-join/group-join-task.pcode.ts`, `frontend/streams/logic/src/review-outsiders/group-outsider-task.pcode.ts`; модуль `platform/ui/src/streams/streams.ui-module.ts`, реестр `frontend/streams/logic/src/streams-codes.ts` |
| вклад анкет | новый `platform/ui/src/questionnaire/fill-questionnaire/questionnaire-task.plug.ts`; код `frontend/questionnaire/logic/src/fill-questionnaire/questionnaire-task.pcode.ts`; модуль `platform/ui/src/questionnaire/questionnaire.ui-module.ts`, реестр `frontend/questionnaire/logic/src/questionnaire-codes.ts` |
| общие тексты (переезд к описанию) | `platform/ui/src/streams/shared/student-group-data.ts`, `platform/ui/src/questionnaire/shared/questionnaire-data.ts`, `platform/ui/src/courses/shared/` (файл — по раскладке модуля); потребители в каналах — `frontend/streams/chat/src/decide-group-join/group-request.view.ts`, `frontend/questionnaire/chat/src/fill-questionnaire/questionnaire-continue.view.ts`, `frontend/courses/chat/src/wish-course/course-wish.view.ts` и их `public.ts` |
| заметки «уже решено» по коду | `platform/ui/src/streams/review-outsiders/group-outsiders.screen.ts`, `frontend/streams/logic/src/review-outsiders/group-outsiders.scode.ts` |
| тест-кит хозяина места для вкладов | новый `frontend/app/src/task-case-host.test-kit.ts`, вход `frontend/app/src/testing.ts` |
| вход описания | `platform/ui/src/index.ts` (реэкспорт места, вкладов, переехавших текстов) |
| набор UI | `platform/ui/src/open-school-ui.set.ts` — **без правки**: `StreamsUiModuleDef`, `QuestionnaireUiModuleDef`, `TasksUiModuleDef` уже в `modules` (`platform/ui/src/open-school-ui.set.ts`, `modules`) |

**Вне фазы:** уведомление «📋 Новое дело» и место на нём (Ф2); новые виды дел (Ф2–Ф6); домен — ни одного изменения (`platform/domain`, `backend` не трогаются); счётчик меню — читает `listMyTasks.total` и `MyTasksScreenDef.at({})` (`frontend/home/logic/src/open-menu/home-menu.scode.ts:71`, `:47`), не меняется; экраны решения заявки `groupRequest` и его строки итога (`GROUP_REQUEST_TEXTS`, `platform/ui/src/streams/shared/student-group-data.ts:71`); тексты подтверждений и шагов слова (`GROUP_DECLINE_NOTE`, `GROUP_EXCLUDE_NOTE`, `GROUP_OUTSIDER_CONFIRM`, `QUESTIONNAIRE_ABANDON_CONFIRM`) — берутся как есть.

**Поиск по признаку** (описанное поведение «точка сбора видов» и «строка итога через адрес»), на `78c082a0a`:

```bash
git grep -n -E "точк[аи] сбора|decidedKind|decidedKey|alreadyDecided|DECIDABLE|DecidableTaskKind|MyTaskKind|строк[аиу] итога|параметр(ами|ом) адреса|карточку вида" -- docs platform/ui/docs platform/domain/docs platform/ui/src frontend runners/bot ':!*.snap' ':!docs/state'
git grep -n -E "нов(ый|ого) вид[а]? (дела )?правит|экран знает каждый вид|описывает UI-модуль .tasks.|вид дела на экран|реши по сообщению|берёт отсюда" -- docs platform/ui/docs platform/domain/docs ':!docs/state'
git grep -n -E "@o-scl/fe-(streams|questionnaire|courses)-chat|\.\./\.\./(streams|questionnaire)/" -- platform/ui/src/tasks frontend/tasks
```

Найдено (вне кода самих экранов, который правится целиком):

- решение D-OS-19 — `docs/decisions.md:404` («Карточку вида… описывает UI-модуль `tasks`»), `:408` (п. 3 «для карточки и строки итога»), `:409` (п. 4 «для `catches` экрана»), `:411` («Почему»), `:413` («Цена»: «точка сбора видов», «при видах больше трёх»);
- долг D-DEBT-46 — `docs/roadmap/debt/product.md:109`;
- концепция UI задач — `platform/ui/docs/tasks.md` § 3 (строка 23: строка итога через адрес), § 4 (строка 27: «действие экрана на UC владельца»; строка 31: «Решил кто-то другой»), § 5 целиком (строки 35, 37: «Точка сбора видов», «Цена»);
- концепция домена задач — `platform/domain/docs/task.md:13` («новый вид дела правит владельца и экран «Мои задачи»»);
- оглавление концепций UI — `platform/ui/docs/index.md:7` («добавляешь вид дела на экран»);
- концепции соседей — `platform/ui/docs/courses.md:43` (ссылка на `tasks.md` § 5, «строку… берёт отсюда»), `platform/ui/docs/streams.md:54` (`tasks.md` §4–5);
- принципы пути — `docs/product/path-principles.md:64` («карточка задачи — экран модуля задач») — остаётся верным, правка — ссылкой на вклад (§ 9);
- комментарии кода: `platform/ui/src/tasks/view-my-tasks/my-tasks.screen.ts:257` (Def), `view-my-tasks.story.ts` (связь `leads` на анкету), `frontend/tasks/logic/src/view-my-tasks/my-tasks.scode.ts:139`, `frontend/tasks/logic/src/tasks-test-set.test-kit.ts` («Продолжить анкету» ведёт в чужой модуль), `frontend/courses/chat/src/shared/wish-pending-note.ts`, `frontend/questionnaire/chat/src/shared/questionnaire-words.ts` (оба называют карточку «Моих задач» потребителем);
- импорты сервиса в модули-владельцы — `platform/ui/src/tasks/view-my-tasks/my-tasks.screen.ts:23`, `:24`, `:25`, `:35`, `view-my-tasks.story.ts:3`, `frontend/tasks/chat/src/view-my-tasks/my-tasks.view.ts:1`, `:3`, `:4`, `frontend/tasks/chat/package.json:15`, `:17`, `:18`;
- `docs/state/openSchoolUi/tasks/myTasks.md:52` (параметры `decided*`) — генерируется `bun run docs:gen`.

## 3. Было → станет

| Где | Было | Станет |
|---|---|---|
| сбор видов | `DECIDABLE`, `KINDS`, классы `JoinRequestCard`, `OutsiderCard`, `QuestionnaireCard` у экрана (`frontend/tasks/logic/src/view-my-tasks/my-tasks.scode.ts:50`, `:56`) | место `taskKind` у `tasks`; вклады у `streams` и `questionnaire`; экран зовёт `plugs.show(TaskKindSocketDef, task.kind, { refs: task.refs })` |
| вид без вклада | вид не знаком или `refs` не по схеме → карточка `other` | вида нет среди `plugs.keys(TaskKindSocketDef)` → карточка `other` («реши по сообщению-уведомлению», дни от открытия задачи); `refs` не по схеме → вклад отвечает «дела нет», задача не показана и не в счёте |
| дело уже не ждёт | `NOT_WAITING` (анкета) и `settled` по адресу (решённое прошлым нажатием) | вклад отвечает «дела нет» (`undefined`): заявка не `pending`, участник не `listed`, анкета не в работе; экран пропускает задачу и не считает её — тот же обход соседей, что сейчас (`my-tasks.scode.ts:259`) |
| строка итога | параметры `decidedKind`, `decidedKey`, `alreadyDecided`; чтение исхода у владельца после нажатия | заметка варианта: `done` после успеха, `catches[].note` по коду отказа; ядро перечитывает экран на том же адресе (`node_modules/dmg-ui/packages/core/src/runtime/screen-unit.ts:488`) |
| «ℹ️ уже решено» заявки | с исходом: «…: заявка принята.» / «…: заявка отклонена.» (`frontend/tasks/chat/src/view-my-tasks/my-tasks.view.ts:36`) | «ℹ️ Это дело уже решено.» — исход после чужого решения заметке недоступен (данные — показ до нажатия); вариант spec SC-1 «исход не прочитан» |
| «ℹ️ уже решено» участника | по статусу после нажатия: «исключён», «оставлен», «вышел или учится» (`my-tasks.view.ts:43`) | по коду отказа (§ 5.7) — общие тексты с экраном `groupOutsiders` |
| «о ком», «⏳ Ждёт» | поля карточки вида (`person`, `requestedAt`/`since`, `waitingDays`, `directClosed`), ветки представления на вид | у сервиса по `take.who` и `take.since` вклада; нет `who` — строк «о ком» и «👤 Профиль» нет; нет `since` — строки «⏳ Ждёт» нет |
| «⏳ Ждёт» сегодня | «подана сегодня» / «вошёл сегодня» | «с сегодня» у всех видов (spec § 3) |
| «⏳ Ждёт» без момента | «N дн.» от открытия задачи (примеры `noMoment`, `outsiderNoMoment`) | не бывает: чтение дела отказало — вклада нет или дефект (§ 5.5); у заявки момент обязателен (`get-group-join-request.uc.ts:28`), у участника в списке — всегда есть (`platform/domain/src/stream/group-outsiders.dqs.ts`, `entryOf`: без `since` в список не попадает) |
| текст карточки | заголовок вида жирным, пояснение, строки «подпись: значение» с жирной подписью | `title` жирным (сервис), `lines` обычным текстом — построчно; подписи строк вклада («📚 Курс:», «❓ Осталось вопросов:») теряют жирный — снимки меняются |
| пояснение карточек Т1 | «…Примешь — войдёт в группу; отклонишь — не войдёт, бот напишет ему почему.» (`my-tasks.view.ts:27`, `:41`) | вторая фраза уходит в «что будет» вариантов (spec § 3: «строки — из нынешнего пояснения карточек»); в `lines` — первая фраза |
| варианты | кнопки без пояснения | под сведениями — строки «подпись — что будет» (`PlugLines.variants`), кнопки — одним рядом |
| имена действий | `approve`, `decline`, `exclude`, `keep`, `continueQuestionnaire`, `abandonQuestionnaire` | `groupJoinTask.approve`, `groupJoinTask.decline`, `groupOutsiderTask.exclude`, `groupOutsiderTask.keep`, `questionnaireTask.continue`, `questionnaireTask.abandon` |
| «Прервать» на завершённой анкете | `NOT_ACTIVE` перехвачен молча | заметка «ℹ️ Анкета уже завершена или прервана — дело ушло.» (пустая заметка — нарушение UI-13, `node_modules/dmg-ui/docs/reference/rules.md:46`) |
| сбой чтения дела у владельца | заявка, участник — карточка без момента; анкета — дело скрыто | `NOT_FOUND` и `ACCESS_DENIED` — «дела нет»; прочий отказ — бросок, экран отказывает целиком (D-UI-176 «Цена», `node_modules/dmg-ui/docs/guides/service-module.md:52`) |
| профиль | действие экрана по карточке вида | действие экрана по `take.who`; видно, когда профиль прочитан — как сейчас |
| `primary` экрана | `approve` | нет: основное — только своё действие экрана (UI-16), у решений нет полей — набранный текст и сейчас даёт «Выбери вариант.» (`node_modules/dmg-ui/packages/chat-ui/src/conversation/conversation-input.ts:184`) |
| `catches` экрана | 5 кодов (`my-tasks.screen.ts:417`) | нет: коды — у вариантов вкладов; коды экрана и вклада не объединяются (D-UI-176) |
| `reads` экрана | 6 UC | `ListMyTasksUcDef`, `GetUsersByIdsUcDef`; чтения дел — `reads` вкладов |
| `leads` сторис | `ViewProfileStoryDef`, `FillQuestionnaireStoryDef` | только `ViewProfileStoryDef`: переход варианта объявляет потребитель (`service-module.md:62`) |
| примеры экрана | 27 примеров с карточками видов и `decided*` | примеры с условным вкладом литералом — имён потребителей в Def сервиса нет (`service-module.md:13`) |
| тексты-хозяева | `GROUP_REQUEST_HEAD`, `WISH_PENDING_NOTE`, `QUESTIONNAIRE_WORDS` — в каналах (`frontend/*/chat`) | в описании (`platform/ui`): их берут тексты вкладов и прежние представления через `@o-scl/ui` |
| экран `groupOutsiders` | одна заметка `alreadyDecided` на три кода (`group-outsiders.screen.ts:109`) | заметка на код (§ 5.7) |

## 4. Что уже есть

- **Платформа (берём как есть).** Место, вклад, показ, заметки вклада, место на уведомлении — `node_modules/dmg-ui/docs/guides/service-module.md` § 2–7, D-UI-176 (`bunx dmg-core docs show D-UI-176`); подстановки и заметки — D-UI-175. Представление — `PlugLines` (`node_modules/dmg-ui/packages/chat-ui/src/view/plug-lines.ts:23` — варианты «подпись — что будет»). Генератор — `gen socket`, `gen plug` (`node_modules/dmg-ui/docs/guides/gen-kinds.md:57`).
- **Образец** — учебный проект пакета: место `node_modules/dmg-ui/packages/example/src/platform/ui/profile/check-profile/profile-section.socket.ts:11`; хозяин места — `node_modules/dmg-ui/packages/example/src/platform/ui/profile/check-profile/profile-summary.screen.ts:30` (`sockets`), его код `node_modules/dmg-ui/packages/example/src/frontend/profile/logic/check-profile/profile-summary.scode.ts:44` (`plugs.keys` → `plugs.show`); вклад-решение `node_modules/dmg-ui/packages/example/src/platform/ui/todo/shared/tasks-section.plug.ts:20`, код `node_modules/dmg-ui/packages/example/src/frontend/todo/logic/shared/tasks-section.pcode.ts:26`, тест `node_modules/dmg-ui/packages/example/src/frontend/todo/logic/shared/tasks-section.pcode.test.ts:83`; вклад-переход `node_modules/dmg-ui/packages/example/src/platform/ui/users/shared/account-section.plug.ts:12`, код `node_modules/dmg-ui/packages/example/src/frontend/users/logic/shared/account-section.pcode.ts:19`; пример экрана с условным вкладом — `node_modules/dmg-ui/packages/example/src/platform/ui/profile/check-profile/profile-summary.screen.ts:50` (`withSection`).
- **Проект (берём как есть):** UC решений и чтений потоков и анкет (`platform/domain/src/stream/group-participant/uc/`, `platform/domain/src/questionnaire/questionnaire/uc/`), константы видов и схемы `refs` (`platform/domain/src/stream/stream-tasks.const.ts`, `platform/domain/src/questionnaire/questionnaire-tasks.const.ts`), `TaskRefs` (`platform/domain/src/task/task/task.state.ts:44`); строки «о ком» — `ContactLinks` (`@o-scl/fe-profile-chat/public`), `ProfilePerson` (`frontend/app`), дни по зоне — `LocalZone`; шаги слова и подтверждения — `platform/ui/src/streams/shared/student-group-data.ts:88`, `:98`, `:108`, `platform/ui/src/questionnaire/shared/questionnaire-data.ts:87`; заметки исключения и оставления — `platform/ui/src/streams/review-outsiders/group-outsiders.screen.ts:96`; прогресс анкеты — `QuestionnaireProgress` (`frontend/app`).
- **Чего не создаём заново:** второго чтения профилей у сервиса (одно `getUsersByIds` на страницу, как сейчас); своего «нет имени» у вкладов потоков — берём `NO_NAME` кода экрана `groupOutsiders` (`frontend/streams/logic/src/review-outsiders/group-outsiders.scode.ts:22`, вынести в `frontend/streams/logic/src/shared/`); второго текста заметок участника — один источник на экран `groupOutsiders` и вклад (§ 5.7); второго обхода соседних задач — прежний алгоритм `page()` с заменой `NOT_WAITING` на «показа нет».
- **Долг по узлам** (`git grep -n -E "myTasks|Мои задачи|groupOutsiders|tasks" -- docs/roadmap/debt`): D-DEBT-46 — гасится этой фазой целиком (критерий снятия: `docs/roadmap/debt/product.md:113` — параметров нет, итог — заметкой, «уже решено» — заметкой по коду, сверенному с доменом, и так же на `groupOutsiders`); запись удаляется (знание, а не история). Других записей с триггером по этим узлам не найдено.

## 5. Контракты

### 5.1. Место `taskKind` — `platform/ui/src/tasks/shared/task-kind.socket.ts`

`shared/`, а не папка сторис: хозяев два — экран `myTasks` (Ф1) и уведомление «Новое дело» (Ф2) (`node_modules/dmg-ui/docs/reference/naming.md:22`).

```
TaskKindSocketDef = SocketDef.define({
  name: 'taskKind', label: 'Вид дела',
  description: 'Дело другого модуля в «Моих задачах»: что случилось, сведения, варианты с «что будет»; о ком и с какого момента ждёт — для строк сервиса.',
  given: v.object({ refs: TaskRefs }),            // TaskRefs — из '@o-scl/domain/task/contract'
  take: v.object({
    who:   v.optional(F.uuid('о ком дело: человек, которому показывают «о ком» и «Профиль»; дело о себе — поля нет')),
    since: v.optional(F.timestamp('с какого момента дело ждёт — строка «⏳ Ждёт»; нет — строки нет')),
  }),
  texts: {
    title:  { label: 'Что случилось', description: 'Первая строка карточки; обязательна.', required: true },
    lines:  { label: 'Сведения', description: 'Строки под первой — по одной; пустая после подстановки не показывается.', many: true },
    notice: { label: 'Новое дело', description: 'Строка уведомления о новом деле; нет — берётся «что случилось».' },
  },
  variants: 'any',
})
```

- Ключ вклада — вид дела у владельца (`<модуль>.<имя>`, константа контракта владельца).
- «Дела нет» — `undefined` из `load`; это и «уже не ждёт», и «не тебе» (`ACCESS_DENIED`).
- **`since` необязателен** — уточнение плана § 3 (там `since` без `?`): у дела о себе строки «⏳ Ждёт» нет (анкета сейчас — `my-tasks.view.ts:174`; «Учёба стоит» — spec SC-5), у отзыва о подопечном «о ком» есть, а «Ждёт» нет (spec SC-4). Правило сервиса: «о ком» — по `who`, «⏳ Ждёт» — по `since`, независимо.
- `notice` в карточке не печатается: представление берёт `title` и `lines` по имени, а не `PlugLines.texts` (тот печатает все тексты показа — `node_modules/dmg-ui/packages/chat-ui/src/view/plug-lines.ts:17`).
- В модуле `tasks` — ни одного имени потребителя (ревью сервисного модуля, `service-module.md:112`).

### 5.2. Экран `myTasks` — `platform/ui/src/tasks/view-my-tasks/my-tasks.screen.ts`

- `params: v.strictObject({ page?: … })` — `decidedKind`, `decidedKey`, `alreadyDecided` уходят (UI-19 требует строгую схему, `node_modules/dmg-ui/docs/reference/rules.md:58`; что будет с лежащими адресами — § 10).
- `reads: [ListMyTasksUcDef, GetUsersByIdsUcDef]`.
- `data`:

```
total, page                                   // как сейчас
card?: v.variant('kind', [
  { kind: 'case',
    case: PlugShow.schema(TaskKindSocketDef),  // показ вклада
    about?: { userId, person?: PersonVo, directClosed: boolean },   // по take.who; профиля нет — без person, directClosed false
    waiting?: { days: целое ≥ 0, since: timestamp } },             // по take.since, дни — по зоне места
  { kind: 'other', waitingDays: целое ≥ 0 },   // вида нет среди вкладов места
])
```

- `sockets: [{ socket: TaskKindSocketDef, at: 'card.case' }]` (UI-47 проходит ветви `v.variant`, `node_modules/dmg-ui/docs/reference/rules.md:76`).
- Действия — только сервиса: `profile` (по `about.userId`), `prev`, `next`, `mainMenu` (`back: true`); `approve`…`abandonQuestionnaire` уходят; `primary`, `catches` уходят; `exits` прежние.
- Описание экрана и комментарий Def — без видов: «карточка дела — показ вклада владельца; „о ком“, „сколько ждёт“, „Профиль“, листание — сервиса».
- Примеры (имя вклада — условное `sampleTask`, тексты — нейтральные, как `profile-summary.screen.ts:50`): `case` (с «о ком», ником и «Ждёт: 3 дн., с …», два варианта), `noNick`, `noProfile` («Без имени», без «Профиля»), `closedChat`, `today` («с сегодня»), `self` (без `about` и `waiting` — дело о себе), `disabledVariant` (вариант с причиной), `other`, `empty`, `long` (длинные имя, ник, `title`, три строки `lines` длиной не меньше худшего вклада — название курса `LONG_COURSE_TITLE` из `my-tasks.screen.ts:197`, 12 дел — лимиты CH-01).

### 5.3. Представление — `frontend/tasks/chat/src/view-my-tasks/my-tasks.view.ts`

Порядок: «📋 Мои задачи · k из N» (жирным) — абзац; `title` жирным, `lines` построчно — абзац; «👤 Кто:», «💬 Ник:» (по `about`), «⏳ Ждёт:» (по `waiting`: 0 дн. — «с сегодня», иначе «N дн., с <дата>») — абзац; строка «✉️» (закрытый личный чат) — абзац; строки вариантов `PlugLines.variants(show)`. Кнопки: варианты показа одним рядом (имена — `show.variants[].action`), листание, «👤 Профиль», «↩️ Главное меню» — как сейчас. `other` и пусто — прежние тексты. Слов видов (`GROUP_REQUEST_HEAD`, `WISH_PENDING_NOTE`, `QUESTIONNAIRE_WORDS`, «Участник без основания», «Завершить анкету») в сервисе нет.

### 5.4. Вклады

Общее: `socket: TaskKindSocketDef`; `key` — константа вида; подписи и `hint` вариантов — прежние подписи действий `myTasks` (`my-tasks.screen.ts:335`–`:390`); `name` в данных — имя из профиля, нет профиля — «без имени».

**`groupJoinTask`** (`streams`, `decide-group-join/`), `key: STREAM_TASK_KINDS.groupJoinRequest`, `reads: [GetGroupJoinRequestUcDef, GetUsersByIdsUcDef]`, `data: { participantId: uuid, name: string }`.

| Текст | Шаблон |
|---|---|
| `title` | `GROUP_REQUEST_TEXTS.head` = «🙋 Заявка в группу студентов» (переезд `GROUP_REQUEST_HEAD`, § 5.6) |
| `lines` | «Просится в группу студентов школы, но не учится в потоке и не работает в школе.» |

| Вариант | Вид | «что будет» | Вход | `done` | `catches` |
|---|---|---|---|---|---|
| `approve` «✅ Принять заявку» | решение `ApproveJoinRequestUcDef` | «войдёт в группу студентов и получит сообщение» | — (без подтверждения, как сейчас) | «✅ Заявка принята: {name} в группе студентов.» | `REQUEST_NOT_PENDING` → «ℹ️ Это дело уже решено.»; `NOT_FOUND` → «ℹ️ Решать уже не нужно: заявки больше нет.» |
| `decline` «❌ Отклонить заявку» | решение `DeclineJoinRequestUcDef` | «в группу не войдёт, получит сообщение с причиной» | `fields: [{ name: 'note', meaning: GROUP_DECLINE_NOTE, show: [fieldSkip(GROUP_DECLINE_SKIP)] }]` | «❌ Заявка отклонена: {name}.» | те же |

**`groupOutsiderTask`** (`streams`, `review-outsiders/`), `key: STREAM_TASK_KINDS.groupOutsider`, `reads: [GetGroupOutsiderUcDef, GetUsersByIdsUcDef]`, `data: { participantId, name }`.

| Текст | Шаблон |
|---|---|
| `title` | «🚪 Участник без основания» |
| `lines` | «Вошёл в группу студентов школы, но не учится в потоке и не работает в школе.» |

| Вариант | Вид | «что будет» | Вход | `done` | `catches` |
|---|---|---|---|---|---|
| `exclude` «🚪 Исключить» | `ExcludeOutsiderUcDef` | «бот выведет из группы и напишет почему и как вернуться» | `fields`: `note`, `GROUP_EXCLUDE_NOTE`, пропуск `GROUP_EXCLUDE_SKIP` | `GROUP_OUTSIDER_NOTES.excluded` | `NOT_OUTSIDER`, `HAS_BASIS`, `NOT_FOUND` → § 5.7 |
| `keep` «✅ Оставить» | `KeepOutsiderUcDef` | «больше не спрошу» | `confirm: GROUP_OUTSIDER_CONFIRM.keep` | `GROUP_OUTSIDER_NOTES.kept` | те же |

**`questionnaireTask`** (`questionnaire`, `fill-questionnaire/`), `key: QUESTIONNAIRE_TASK_KINDS.complete`, `reads: [GetRespondentViewUcDef, GetCourseUcDef]`, `data: { questionnaireId: uuid, about: string, courseLine: string, remaining: целое, total: целое }`.

| Текст | Шаблон |
|---|---|
| `title` | «📝 Завершить анкету» |
| `lines` | «{about} не закончена. » + `WISH_PENDING_NOTE`; «{courseLine}»; «❓ Осталось вопросов: {remaining} из {total}» |

`about` — `QUESTIONNAIRE_WORDS.ofCourse(курс)` или «Анкета»; `courseLine` — «📚 Курс: <курс>» или пусто (строка списка, пустая после подстановки, не показывается — `node_modules/dmg-ui/packages/core/src/manifest/plug-show.ts:62`; подпись «📚 Курс:» — константа рядом с `QUESTIONNAIRE_WORDS`).

| Вариант | Вид | «что будет» | Вход | `done` | `catches` |
|---|---|---|---|---|---|
| `continue` «▶️ Продолжить анкету» | переход `to: [QuestionnaireScreenDef]` — `start` сторис `fillQuestionnaire` модуля вклада (UI-03) | «откроется следующий вопрос, ответы сохранены» | — | — | — |
| `abandon` «⏹ Прервать анкету» | `AbandonUcDef` | «ответы сохранятся, дело уйдёт» | `confirm: QUESTIONNAIRE_ABANDON_CONFIRM` | нет (строки итога нет — как сейчас) | `NOT_ACTIVE` → «ℹ️ Анкета уже завершена или прервана — дело ушло.» |

### 5.5. Код вкладов (`*.pcode.ts`, класс от `PlugCode`)

| Код | `load` → показ | → «дела нет» (`undefined`) | → бросок (дефект) | карты |
|---|---|---|---|---|
| `GroupJoinTaskPlugCode` | `refs` по `StreamTaskRefs.groupJoinRequest`; заявка `pending` → `data { participantId, name }`, `take { who: userId, since: requestedAt }` | `refs` не по схеме; отказ `NOT_FOUND` или `ACCESS_DENIED`; статус ≠ `pending` | прочий отказ `getGroupJoinRequest` | `commands`: `approve` → `{ participantId }`; `decline` → `{ participantId, note? }` из входа поля |
| `GroupOutsiderTaskPlugCode` | `refs` по `StreamTaskRefs.groupOutsider`; статус `listed` → `data`, `take { who: userId, since }` | то же; статус ≠ `listed` | прочий отказ `getGroupOutsider` | `commands`: `exclude` → `{ participantId, note? }`; `keep` → `{ participantId }` |
| `QuestionnaireTaskPlugCode` | `refs` по `QuestionnaireTaskRefs.complete`; статус `in_progress` и есть вопрос → `data`, `take: {}` | `refs` не по схеме; отказ `NOT_FOUND` или `ACCESS_DENIED`; статус ≠ `in_progress` или вопроса нет | прочий отказ `getRespondentView` | `commands`: `abandon` → `{ questionnaireId }`; `go`: `continue` → `QuestionnaireScreenDef.at({ questionnaireId })` |

- Отказ `getUsersByIds` и «профиля нет» → `name` «без имени», показ есть (сейчас так у строки итога: «Без имени» — `frontend/tasks/chat/src/view-my-tasks/my-tasks.view.ts:91`; строчными — как в заметках `groupOutsiders`). Отказ `getCourse` или курса нет → без курса (как сейчас, `questionnaire-card.ts`).
- `take: {}` у анкеты обязателен: место с `take` сверяет его схемой, `undefined` — дефект (`node_modules/dmg-ui/packages/core/src/runtime/plug-unit.ts:180`).
- `ACCESS_DENIED` — «дела нет», а не дефект: исполнитель, потерявший право, увидел бы отказ всего экрана до суточной сверки, которая закрывает задачи ушедших исполнителей (D-OS-19, `docs/decisions.md:402`, `syncTasks`).

### 5.6. Общие тексты — переезд к описанию

Тексты вклада живут в Def (`platform/ui`); описание не видит каналов (UI-28), код вклада — каналов своего и чужих модулей (UI-30, `node_modules/dmg-ui/docs/reference/rules.md:86`). Поэтому хозяин текста переезжает в описание, прежние потребители берут его из `@o-scl/ui`:

| Текст | Было | Станет | Потребители |
|---|---|---|---|
| «🙋 Заявка в группу студентов» | `GROUP_REQUEST_HEAD`, `frontend/streams/chat/src/decide-group-join/group-request-head.ts:5` | `GROUP_REQUEST_TEXTS.head`, `platform/ui/src/streams/shared/student-group-data.ts` | `group-request.view.ts`, `groupJoinTask` |
| пояснение «желание не записано» | `WISH_PENDING_NOTE`, `frontend/courses/chat/src/shared/wish-pending-note.ts:6` | `platform/ui/src/courses/shared/` | `course-wish.view.ts`, `questionnaireTask` |
| «Анкета по курсу «…»» | `QUESTIONNAIRE_WORDS`, `frontend/questionnaire/chat/src/shared/questionnaire-words.ts:5` | `platform/ui/src/questionnaire/shared/questionnaire-data.ts` | `questionnaire-continue.view.ts`, `QuestionnaireTaskPlugCode` |

Экспорт из `public.ts` каналов снимается, если других потребителей нет (`git grep -n "GROUP_REQUEST_HEAD\|WISH_PENDING_NOTE\|QUESTIONNAIRE_WORDS" -- frontend` на `78c082a0a`: только перечисленные и `my-tasks.view.ts`).

### 5.7. Заметки «уже решено» по коду — участник без основания

Один источник — `GROUP_OUTSIDER_NOTES` в `platform/ui/src/streams/shared/student-group-data.ts`; его берут `notes` экрана `groupOutsiders` (вместо одной `alreadyDecided`) и `done`/`catches` вклада `groupOutsiderTask`. Подстановка `{name}` — поле `name` и в данных заметки экрана, и в данных вклада.

| Код | Когда бывает (сверено с доменом) | Текст |
|---|---|---|
| — (`done` исключения) | — | «🚪 Участник исключён из группы студентов: {name}.» (`group-outsiders.screen.ts:98`) |
| — (`done` оставления) | — | «✅ Участник оставлен в группе студентов: {name}.» (`:104`) |
| `NOT_OUTSIDER` | вход в обход снят: решил другой организатор (`isOutsider`, `platform/domain/src/stream/group-participant/group-participant.ar.ts:121`), человек вышел из группы (`noteLeft`, `:356`) или появилось основание и вход снят (`:204`); проверка — `:309`, `:335` | «ℹ️ Решать уже не нужно: {name} — решение уже принято, человек вышел из группы или теперь учится.» (прежний текст `:111`) |
| `HAS_BASIS` | основание есть, а вход в обход ещё не снят (`:310`, `:336`) | «ℹ️ Решать уже не нужно: {name} теперь учится или работает в школе.» |
| `NOT_FOUND` | записи участника нет (`backend/stream/src/group-participant/uc/exclude-outsider.uc.ts:53`); путей удаления записи нет — только чужой или устаревший id | «ℹ️ Решать уже не нужно: {name} — участника группы больше нет.» |

Код экрана `groupOutsiders` в `caught` выбирает заметку по коду ошибки (сейчас одна, `frontend/streams/logic/src/review-outsiders/group-outsiders.scode.ts:53`).

### 5.8. Регистрация и генератор

```bash
bun run gen socket tasks shared task-kind
bun run gen plug streams decide-group-join group-join-task tasks/shared/task-kind
bun run gen plug streams review-outsiders group-outsider-task tasks/shared/task-kind
bun run gen plug questionnaire fill-questionnaire questionnaire-task tasks/shared/task-kind
```

Аргументы — `node_modules/dmg-ui/docs/guides/gen-kinds.md:56`, `:57`. Маркеров `// gen:sockets`, `// gen:plugs` в модулях нет (`git grep -n "gen:sockets\|gen:plugs" -- platform/ui/src` — пусто): строки `sockets: [TaskKindSocketDef]` в `TasksUiModuleDef` и `plugs: […]` в `StreamsUiModuleDef`, `QuestionnaireUiModuleDef` — вручную (генератор выведет их в «Вставь вручную», `gen-kinds.md:97`); маркеры дописать. `CodeLoader.plug` — в `streamsCodes`, `questionnaireCodes` (UI-06, `rules.md:142`); реестр `tasksCodes` не меняется. Реэкспорт — `platform/ui/src/index.ts`.

### 5.9. Тест-киты

- **`TasksTestSet`** (`frontend/tasks/logic/src/tasks-test-set.test-kit.ts`): модули — `tasks`, `profile` (`ForeignCodes`) и тестовый модуль с условным вкладом в `taskKind` (ключ `test.case`; `load` отвечает по `refs` задачи: показ с `who`/`since` или без, «дела нет»); `QuestionnaireUiModuleDef` из набора уходит. Мир `TasksWorld` теряет чтения и команды потоков и анкет — их проверяют вклады.
- **`TaskCaseHost`** (`frontend/app/src/task-case-host.test-kit.ts`, вход `@o-scl/fe-app/testing`): набор для теста кода вклада у владельца — настоящий `MyTasksScreenDef` и модуль владельца с его реестром; код экрана задач — подставной: одна задача (вид, `refs`) → `{ total: 1, page: 0, card: { kind: 'case', case } }` через `plugs.show`, «дела нет» → без карточки. Нужен, потому что код модуля не видит кода другого модуля (UI-30): настоящий `tasksCodes` в тесте `streams` недоступен. Образец сборки — `TasksTestSet`; сцена пакета — `node_modules/dmg-ui/packages/core/testing/ui-plug.fixture.ts:44`. Сверить `arch:check` (UI-29, NM-01) на ките в `frontend/app` — **не сверено**; отказ — тот же кит в `*-test-set.test-kit.ts` каждого владельца с записью копии в журнал.

### 5.10. Новая форма для потребителей — неверное объявление вклада

| Неверное объявление | Отказ | Где ловится |
|---|---|---|
| вклад без `title` | бросок конструктора `PlugDef` | машина, пакет (`service-module.md:106`) — тест не пишется |
| текст вне договора (`body`), `lines` строкой | бросок конструктора | то же |
| два вклада с одним ключом (видом) | бросок набора | то же |
| пустое «что будет» | UI-46 | `arch:check` |
| `{путь}` не в `data` вклада (в тексте, «что будет», `done`, `catches`) | UI-44 | `arch:check` |
| переход не на `start` сторис модуля вклада | UI-03 | `arch:check` |
| нет `CodeLoader.plug` | UI-06 | конструктор реестра |
| `take` не по схеме (`who` не uuid, `take` не отдан) | `CodeDefect`: экран отказывает целиком | случай теста кода вклада анкеты: показ есть с `take: {}` (§ 7, П-А1) |
| `refs` задачи не по схеме вида | «дела нет» | случай теста кода каждого вклада |
| `notice` пуст | показ без `notice`, уведомление Ф2 берёт `title` | Ф2 |

### 5.11. D-OS-19 — что правит architect (`docs/decisions.md`)

- **«Карточку вида…»** (`:404`) → «Карточку вида приносит владелец вкладом (`PlugDef`, D-UI-176 `dmg-ui`) в место `taskKind` UI-модуля `tasks`: тексты по договору места (`title`, `lines`, `notice`), варианты — решение UC владельца с заметками итога `done`/`catches`, переход на `start` сторис владельца; `take` — о ком (`who?`) и с какого момента (`since?`). „О ком“, „сколько ждёт“, „Профиль“, „k из N“ и листание — сервиса; имён владельцев в модуле `tasks` нет».
- **Контракт, п. 3** (`:408`) → «точечное чтение дела со статусом — для `load` вклада: дело не ждёт или не этому исполнителю — „дела нет“».
- **Контракт, п. 4** (`:409`) → «UC решения с ошибками „уже решено“ — для `catches` варианта вклада (заметка на код) и/или, для дела-пути, `start` сторис для варианта-перехода».
- **Новый п. 6** → «вклад в своём UI-модуле: `<вид>-task.plug.ts` и `.pcode.ts`, ключ — константа вида; запись `CodeLoader.plug`».
- **«Почему»** (`:411`) → «новый вид правит только владельца — домен и его UI-модуль; модуль задач и UI-модуль `tasks` — нет».
- **«Цена»** (`:413`) → снять «карточки с кнопками — новый вид правит и владельца, и экран `myTasks` (точка сбора видов); при видах больше трёх — пересмотр…»; добавить цену D-UI-176: сбой чтения одного вклада (кроме «дела нет») — отказ всего экрана; «уже решено» не знает исхода чужого решения.
- Подпись — «architect (вклады вместо точки сбора, Т3 Ф1), 2026-12-…».

## 6. Сохраняемое поведение

Эталон — код на `78c082a0a` и его тесты. Не меняется:

1. Дела — по одному, давние первыми, «📋 Мои задачи · k из N», номер за краем — страница домена; «◀️ Пред.» / «След. ▶️» видны по краям; «↩️ Главное меню» вместо «Назад» (`back`).
2. Дело, которое уже не ждёт (решено этим или чужим нажатием, анкета завершена или прервана), не показано и не в счёте, даже если реакция владельца ещё не закрыла задачу; на его месте — следующее, за последним — предыдущее.
3. Решения: «Принять» — без подтверждения; «Отклонить» и «Исключить» — шаг слова организатора вместо подтверждения, «…без слова» — UC без `note`; «Оставить» и «Прервать анкету» — с прежними подтверждениями; входы UC — те же (`participantId`, `note?`, `questionnaireId`).
4. Строки итога после успеха: «✅ Заявка принята: <имя> в группе студентов.», «❌ Заявка отклонена: <имя>.», «🚪 Участник исключён из группы студентов: <имя>.», «✅ Участник оставлен в группе студентов: <имя>.»; у «Прервать анкету» — без строки.
5. «👤 Кто:», «💬 Ник:» ссылкой, «👤 Кто: Без имени» без профиля, строка «✉️» при закрытом личном чате (с ником и без), «👤 Профиль» — только с прочитанным профилем; у анкеты строк «о ком» и «Ждёт» нет.
6. Дни ожидания — календарные по зоне места, по часам приложения (e2e `tasks.e2e.test.ts:303`).
7. Дел нет — «Ничего не ждёт. Новое дело придёт сообщением и появится здесь.»; вид без карточки — «Дело без карточки…» с днями от открытия задачи.
8. Анкета: курс и «Осталось вопросов: k из N»; «Продолжить анкету» — анкета на текущем вопросе.

Меняется сознательно — § 3: «уже решено» (тексты по коду), «с сегодня», «что будет», вторая фраза пояснений, жирный подписей строк вклада, заметка `NOT_ACTIVE`, отказ экрана при сбое чтения дела, «без имени» строчными в заметках.

## 7. Случаи

**Порядок работы (ритм — пачкой).** 1) Характеризация на текущем коде — новые e2e Х-1…Х-4 зелёные до правок. 2) Красные тесты по контрактам (вклады, сервис, `groupOutsiders`). 3) Код. 4) Х-1…Х-4 зелёные без правки, кроме строк, названных в § 3 (их правка — отдельным коммитом с перечнем).

**Характеризация — e2e (`runners/bot/tests/e2e/tasks.e2e.test.ts`, `BotWorld`).** Уровень — путь человека сквозь сборку: только здесь видно, что вклады чужих модулей собраны в боте (набор, реестры, кнопки).

- Х-1. «Отклонить» с карточки: шаг слова → слово → `declineChatJoinRequest`, строка «❌ Заявка отклонена: Аскар.», «Ничего не ждёт». (Сейчас пути отклонения в e2e нет: `grep -n "test(" runners/bot/tests/e2e/tasks.e2e.test.ts` — 5 сценариев, отклонения нет.)
- Х-2. Анкета через «Мои задачи»: желающий начал анкету и ушёл → `/tasks` → «📝 Завершить анкету», «Осталось вопросов» → «▶️ Продолжить анкету» → текущий вопрос; второй прогон — «⏹ Прервать анкету» → «Да» → «Ничего не ждёт». (Сейчас пути нет: `git grep -n "Завершить анкету" -- runners/bot/tests` — пусто.)
- Х-3. Имеющиеся 5 сценариев (`tasks.e2e.test.ts:130`, `:172`, `:216`, `:258`, `:303`) — без правки, кроме `:303`: «подана сегодня» → «с сегодня»; заметка итога может прийти отдельным сообщением перед видом (D-UI-175 — «перед видом одним показом»): ожидание по `last()` правится под фактическое, смысл тот же (**не сверено**).
- Х-4. Строки «что будет» на карточке заявки (одна проверка «подпись — что будет» у «✅ Принять заявку») — красный до кода, единственное ожидаемое новое в e2e.

**Красные по контракту — по уровням, от очевидного к неочевидному.**

*Код вкладов — `RuntimeKit` через `TaskCaseHost` (строка «Код вклада», `node_modules/dmg-ui/docs/reference/testing.md:21`).*

`group-join-task.pcode.test.ts`:
- П-З1. Заявка ждёт: показ — `title`, `lines`, варианты «подпись — что будет», `take { who, since }`; чтения — заявка и профили одним вызовом.
- П-З2. «Принять» → `approveJoinRequest { participantId }`, исход `stayed`, заметка «✅ Заявка принята: <имя> в группе студентов.».
- П-З3. «Отклонить»: без ввода UC не вызван, исход — запрос поля; со словом → `declineJoinRequest { participantId, note }`, заметка «❌ Заявка отклонена: <имя>.»; без слова — без `note`.
- П-З4. Профиля нет и отказ `getUsersByIds` → в заметке «без имени», показ есть.
- П-З5. Заявка не `pending` (`approved`, `declined`) → дела нет: карточки нет.
- П-З6. `NOT_FOUND`, `ACCESS_DENIED` чтения → дела нет; `SERVER_INTERNAL` → экран отказал (`refused`).
- П-З7. `refs` не по схеме → дела нет, заявку не читают.
- П-З8. Отказ решения `REQUEST_NOT_PENDING` → «ℹ️ Это дело уже решено.»; `NOT_FOUND` → «ℹ️ Решать уже не нужно: заявки больше нет.» — у `approve` и `decline`.

`group-outsider-task.pcode.test.ts`:
- П-У1. Участник `listed`: показ, `take { who, since }`.
- П-У2. «Оставить» — сначала подтверждение; «Да» → `keepOutsider`, заметка оставления.
- П-У3. «Исключить»: шаг слова; со словом и без → `excludeOutsider`, заметка исключения.
- П-У4. Статус `excluded`, `kept`, `gone` → дела нет.
- П-У5. `NOT_OUTSIDER`, `HAS_BASIS`, `NOT_FOUND` у обоих вариантов → своя заметка § 5.7 (таблица `test.each` — три кода × два варианта).
- П-У6. Отказы чтения и `refs` — как П-З6, П-З7; профиля нет — «без имени».

`questionnaire-task.pcode.test.ts`:
- П-А1. Анкета в работе: показ с курсом («Анкета по курсу «…» не закончена. …», «📚 Курс: …», «❓ Осталось вопросов: k из N»), `take: {}`, строк «о ком» и «Ждёт» нет.
- П-А2. Курса в `refs` нет — без курса, курс не читается; отказ `getCourse` — без курса, показ есть.
- П-А3. Анкета не в работе (`completed`, `abandoned`) или вопроса нет → дела нет; `NOT_FOUND` чтения → дела нет; `SERVER_INTERNAL` → отказ экрана.
- П-А4. «Продолжить» → адрес `questionnaire { questionnaireId }`, UC не вызван.
- П-А5. «Прервать» — сначала подтверждение; «Да» → `abandon { questionnaireId }`, исход `stayed` без заметки.
- П-А6. `NOT_ACTIVE` → «ℹ️ Анкета уже завершена или прервана — дело ушло.».

*Код экрана сервиса — `RuntimeKit`, `TasksTestSet` с условным вкладом (`my-tasks.scode.test.ts`).*
- С-1. Дел нет → `total 0`, `page 0`, карточки нет; номер за краем — страница домена.
- С-2. Задача вида с вкладом → `card.case` — показ вклада, `given.refs` — `refs` задачи.
- С-3. `who` → `about`: человек одним чтением профилей; закрытый личный чат → `directClosed`; профиля нет → без `person`, `directClosed false`; отказ чтения профилей → то же, экран открыт.
- С-4. `since` → `waiting.days` по зоне места (`Asia/Oral` и др. — прежняя таблица `my-tasks.scode.test.ts:298`); сегодня — 0.
- С-5. Без `who` и `since` → ни `about`, ни `waiting`; профили не читаются.
- С-6. Вклад отвечает «дела нет» → задача не показана и не в счёте: на её месте следующая; последняя — предыдущая; все — пусто (прежние таблицы `:409`, `:881`, `:985` на одном условном вкладе).
- С-7. Вида нет среди вкладов места → `other` с днями от открытия задачи.
- С-8. Видимость действий: `profile` — только с `about.person`; `prev`/`next` по краям; варианты вклада — в `actions` вида (таблица `:532` переписана на условный вклад).
- С-9. Двери: `profile` → профиль `about.userId`, `prev`/`next` → соседняя страница, `mainMenu` → выход (`:584`).

*Код экрана `groupOutsiders` (`frontend/streams/logic/src/review-outsiders/group-outsiders.scode.test.ts`).*
- Г-1. Перехват `NOT_OUTSIDER`, `HAS_BASIS`, `NOT_FOUND` → своя заметка § 5.7 (сейчас одна проверка на «Решать уже не нужно» — переписать в таблицу кодов).

*Представление — `my-tasks.view.test.ts` (только то, чего снимок не различает, `testing.md`, строка «Представление»).*
- В-1. `notice` показа в карточку не попадает (договор Ф2).
- В-2. Варианты — одним рядом, в порядке показа.
- В-3. «⏳ Ждёт» сегодня — «с сегодня» без даты; без `waiting` строки нет; `other` сегодня — «меньше суток».
- В-4. Закрытый личный чат — строка «✉️» с ником и без; профиля нет — «как найдёшь» (прежние `:81`, `:101`).

*Снимки — превью бота (`runners/bot/src/ui/open-school-bot.preview.test.ts:394`).* Список примеров `myTasks` — новый (§ 5.2); снимки всех прежних 27 удаляются, новых 10 — ревьюер читает diff `.snap`.

*e2e — сверх характеризации.*
- Е-1. Лежащий снимок беседы: организатор открыл `/tasks`; тест дописывает в снимок адрес `myTasks` с прежними `decidedKind`, `decidedKey`, `alreadyDecided`, перезапуск бота, любое сообщение → заметка «Прежний экран не восстановлен — начнём сначала.» и главное меню; бот не падает (данные — `world.conversations`, приём капсулы — `runners/bot/tests/helpers/data-capsule.ts:15`).
- Е-2. Лежащая ссылка: файл ссылки в `links/open-school-bot` с тем же адресом → `/start <код>` → «Ссылка не найдена.» и главное меню.
- Е-3. Кнопка прежнего показа (действие `approve`) после перезапуска → решения нет (`approveChatJoinRequest` не вызван), бот отвечает текстом платформы, не падает; какой текст — зафиксировать фактическое (по коду — «Действие сейчас недоступно.», `node_modules/dmg-ui/packages/core/src/runtime/action-run.ts:53`; **не сверено** прогоном).

**Не проверяем повторно:** сверку вклада с договором, ключ места, «что будет» не пусто, пути подстановок — конструктор, набор, граф (§ 5.10); сборку показа и заметки из Def (`PlugShow`, `ActionRun.noteText`) — пакет; «вариант виден, пока показ в `at`» — пакет; права и статусы решений — тесты домена потоков и анкет; тексты карточек дословно — снимки и тесты кода вклада (в e2e — только Х-4 и имена).

**Пересмотр тестов модуля `tasks` целиком** (TST-08, `docs/guides/architecture/rules.md:35`). `my-tasks.scode.test.ts` — 49 тестов, `my-tasks.view.test.ts` — 13 (`grep -c "^\s*test(\|^\s*test.each("`, на `78c082a0a`).

| Блок (строка) | Что защищал | Куда |
|---|---|---|
| открытие (`:116`) | число, страница, карточка заявки, одно чтение профилей; пусто; за краем | С-1, С-2, С-3; карточка заявки — П-З1 |
| закрытый чат подавшего / участника (`:159`, `:203`) | `directClosed` по профилю | С-3 (один раз на условном вкладе) |
| карточка заявки без сведений (`:246`) | без человека; заявка не прочитана → дни от задачи | С-3; «дни от задачи» — удалить: поведения больше нет (§ 3) |
| дни по зоне (`:292`) | календарные дни по зоне | С-4 |
| незнакомое дело (`:310`) | `other` для чужого вида и `refs` не по схеме | С-7; `refs` не по схеме — П-З7, П-У6 |
| строка итога (`:335`, `:789`, `:860`) | исход и человек по статусу после нажатия | заметки `done` — П-З2, П-З3, П-У2, П-У3; «уже решено» — П-З8, П-У5; чтение исхода после нажатия — удалить: механизма больше нет |
| задача решённого ещё открыта (`:404`, `:880`) | не показывать и не считать решённое | С-6 (сервис) + П-З5, П-У4 (вклад говорит «дела нет») |
| решение на карточке (`:451`, `:661`) | входы UC, шаг слова, подтверждение, переход | П-З2, П-З3, П-У2, П-У3 |
| перехват «уже решено» (`:503`, `:729`) | отказ → та же страница с признаком | П-З8, П-У5 |
| какие действия видны (`:531`) | видимость решений по виду карточки | С-8; по виду — исчезает (варианты — показ вклада, пакет) |
| двери (`:583`) | цели `profile`, листания, меню | С-9; цели вариантов — П-А4 |
| «Профиль» участника (`:778`) | профиль человека карточки | С-9 |
| карточка анкеты (`:903`) | курс, осталось, без курса, отказ курса, `refs`, две анкеты | П-А1, П-А2, П-З7-аналог в П-А3; «две анкеты — два дела» — С-2 (две задачи одного вида на условном вкладе) |
| анкета не в работе (`:981`) | скрыть и не считать | С-6 + П-А3 |
| «Продолжить» / «Прервать» (`:1033`) | переход, подтверждение, `abandon`, `NOT_ACTIVE` молча | П-А4, П-А5, П-А6 (теперь с заметкой) |
| действия у анкеты (`:1102`) | видимость кнопок анкеты | удалить: варианты вклада видит пакет |
| view: ник, «Без имени», «✉️» (`:73`–`:122`) | строки «о ком» | В-4; «Без имени» — снимок `noProfile` |
| view: «подана/вошёл сегодня», без момента (`:130`–`:156`) | значение «Ждёт» | В-3; «без момента» — удалить (§ 3) |
| view: дело без карточки (`:162`) | подсказка и дни | снимок `other` + В-3 |
| view: анкета (`:178`–`:202`) | пояснение без курса, кнопки рядом | П-А1/П-А2 (тексты показа), В-2 (ряд) |
| view: «уже не ждёт» (`:222`) | короткий текст без слова «основание» | Г-1 и П-У5 (тексты заметок по коду) |

## 8. Критерии приёмки фазы

Ожидаемые итоги «было» — прогоны на `78c082a0a`.

1. `bun run check` — зелёный (гейт работы; было зелёным на `911f9a9ed`, журнал работы).
2. `bun test runners/bot/tests/e2e/tasks.e2e.test.ts` — зелёный; diff сценариев против Х-1…Х-3 — только строки § 3 (`с сегодня`, Х-4, место заметки).
3. `git grep -n -E "decidedKind|decidedKey|alreadyDecided|DECIDABLE|DecidableTaskKind|MyTaskKind|NOT_WAITING" -- platform frontend runners docs/state` — пусто (было: 64 строки — та же команда с `| wc -l`).
4. `git grep -l "PlugDef.define" -- platform` — ровно 3 файла: `group-join-task.plug.ts`, `group-outsider-task.plug.ts`, `questionnaire-task.plug.ts`; `git grep -l "SocketDef.define" -- platform` — 1 (`task-kind.socket.ts`). Было: 0 (`git grep -l -E "SocketDef|PlugDef" -- platform frontend runners` — пусто).
5. Сервис не знает потребителей: `git grep -n -E "@o-scl/fe-(streams|questionnaire|courses)-chat|/(streams|questionnaire|courses)/|STREAM_TASK_KINDS|QUESTIONNAIRE_TASK_KINDS" -- platform/ui/src/tasks frontend/tasks ':!*.test.ts' ':!*.test-kit.ts'` — пусто (было: 19 строк — та же команда с `| wc -l`).
6. `bun run arch:check` — без нарушений; правила фазы: UI-03, UI-06, UI-13, UI-16, UI-19, UI-28, UI-30, UI-44…UI-47, D-OS-20, NM-01.
7. Лежащий снимок и ссылка с `decided*` — Е-1, Е-2 зелёные; кнопка прежнего показа — Е-3 зелёный.
8. D-DEBT-46 снят: `bunx dmg-core docs show D-DEBT-46` — записи нет; `bun run docs:check`, `bunx dmg-core docs --check`, `bun run docs:gen:check` — зелёные.
9. D-OS-19 правлен по § 5.11: `bunx dmg-core docs show D-OS-19 | grep -c "точка сбора"` — 0.

## 9. Документы

Места — тем же поиском, что в § 2. Факт «как экран принимает виды» живёт в концепции `platform/ui/docs/tasks.md`, остальные — ссылкой.

| Документ | Что |
|---|---|
| `docs/decisions.md`, D-OS-19 | § 5.11 — architect |
| `docs/roadmap/debt/product.md:109` | D-DEBT-46 удалить |
| `platform/ui/docs/tasks.md` | § 3 — строка итога = заметка варианта вклада; § 4 — решение = вариант вклада владельца, «Решил кто-то другой» — заметка по коду; § 5 переписать: «Место „вид дела“» — договор, кто что приносит, «дела нет», вид без вклада — «реши по сообщению»; «Цена» — по D-OS-19 |
| `platform/domain/docs/task.md:13` | «новый вид дела правит владельца и экран» → «правит только владельца (домен и его UI-модуль)» |
| `platform/ui/docs/index.md:7` | «добавляешь вид дела на экран» → «меняешь место „вид дела“» |
| `platform/ui/docs/courses.md:43` | «строку о незаписанном желании берёт отсюда» → текст у описания курсов; ссылка на § 5 — актуальная |
| `platform/ui/docs/streams.md:54`, `platform/ui/docs/questionnaire.md` | одной фразой: карточки «Моих задач» — вклады `streams` / `questionnaire` (D-OS-19) |
| `docs/product/path-principles.md:64` | «карточка задачи — экран модуля задач» → «… карточку приносит владелец вкладом» |
| `docs/state/` | `bun run docs:gen` |
| комментарии кода (§ 2) | под новое устройство |
| `docs/guides/architecture/ui-module.md` | не затронут: сервисный модуль описан пакетом; школьной привязки нет. Кит `TaskCaseHost` — строкой в § 3 «Тестирование», если он ляжет в `fe-app` |

## 10. Данные и доступ

**Данные** (data-keeper). Домен и формат записей не меняются; живые данные не читались.

| Что | Было | Станет | Новый код читает старое | Откат | Действие |
|---|---|---|---|---|---|
| снимок беседы на `myTasks` с `decided*` (`data/conversations/`) | адрес с параметрами из `v.strictObject` | параметров нет | **нет**: `AddressCodec.decode` → `invalidParams` (`node_modules/dmg-ui/packages/core/src/address/address-codec.ts:38`), `restore` — отказ (`node_modules/dmg-ui/packages/core/src/runtime/screen-runtime.ts:73`), беседа — «Прежний экран не восстановлен — начнём сначала.» и главное меню (`node_modules/dmg-ui/packages/chat-ui/src/conversation/conversation.ts:356`) | прежний код читает новые снимки (`{ page }` — подмножество) | без миграции; Е-1 |
| элемент пути «Назад» с тем же адресом | — | — | то же: шаг назад не поднимется — заметка и меню (`node_modules/dmg-ui/packages/chat-ui/src/conversation/conversation-screens.ts:233`) | — | покрыто Е-1 тем же механизмом |
| ссылка `/start <код>` с тем же адресом (`data/links/`) | — | — | «Ссылка не найдена.» и меню (`node_modules/dmg-ui/packages/chat-ui/src/conversation/screen-links.ts:86`) | — | Е-2 |
| кнопки и черновик ввода прежнего показа `myTasks` (`approve`, `decline`…) | действие экрана | действия нет | нажатие → `unavailable` (`node_modules/dmg-ui/packages/core/src/runtime/action-run.ts:53`); черновик слова — фраза о прерванном вводе (`conversation.ts:354`; **не сверено** прогоном) | — | Е-3 |

**Выбор:** параметры не оставляем необязательными. Причина: сбоя нет — платформа откатывает беседу в меню с заметкой один раз на беседу; ссылки хранятся без срока (`docs/guides/architecture/frontend.md:27`, «Предела и срока нет»), поэтому «оставить и игнорировать» стал бы долгом без даты снятия, а параметры — ложью в графе и `docs/state`. Сколько бесед и ссылок лежит с `decided*` — **не сверено** (живые данные): только чтение `grep -l decidedKind` по `data/conversations/`, `data/links/` с разрешения Нурболата — строкой в проверку выпуска, если координатор сочтёт нужным; на решение не влияет.

**Доступ** — триггер не сработал (вводная брифа).

## 11. Не покрыто платформой

- **Превью вклада.** У вклада нет примеров: снимок реального текста карточки (тексты трёх вкладов в беседе) превью не даёт — экран сервиса показывает только условный вклад (`service-module.md:13`). Обход: тексты показа — тестами кода вклада (П-З1, П-У1, П-А1), раскладка — снимками сервиса, лимиты — примером `long` с длинами худшего вклада, путь — e2e. Регистрация — tech-lead: наблюдение «превью вклада» в журнал работы; заявка — при втором продукте или когда Ф2–Ф6 добавят вклады без снимков (кандидат, не блокер).
- **Исход чужого решения в заметке «уже решено».** Заметке доступны только данные показа до нажатия. Обход — текст без исхода (spec SC-1 допускает); заявки нет.
- Пустая заметка перехвата запрещена (UI-13) — для тихого отказа нужен текст (`NOT_ACTIVE`, § 5.4); заявки нет.

## 12. Комнаты

Одна комната реализации, Opus — эталон: первое место и первые вклады в проекте, по ним пойдут Ф2–Ф6. Ритм — пачкой с характеризацией: Х-1…Х-4 → все красные тесты § 7 → код → снимки и документы. Файлы — все из § 2. Правка D-OS-19 — architect в той же комнате после кода (по факту контракта) или отдельным шагом до ревью (tasks.md, Ф1, вторая строка). Ревью фазы — отдельной комнатой (plan.md § 4).

## 13. Риски, решения, вопросы, вердикты

### Риски

- **Порядок реакций.** После решения экран перечитывается сразу, реакция потоков закрывает задачу позже: вклад читает статус дела у владельца и отвечает «дела нет» — решённое не мелькает (как сейчас, `my-tasks.scode.ts:251`). Пока реакция не дошла, «k из N» уже без решённого, а счётчик меню (`listMyTasks.total`) — ещё с ним (как сейчас).
- **Отказ экрана целиком** при сбое чтения одного вклада (кроме «дела нет») — цена D-UI-176; раньше карточка показывалась без момента.
- **Лишнее чтение:** профили читают и вклад (имя для заметки), и сервис (о ком) — 4 вызова на страницу вместо 3.
- **Заметка и `last()` в e2e** — место заметки в Telegram (отдельное сообщение или голова вида) не сверено; правка ожиданий без смены смысла.
- **Кит `TaskCaseHost` в `fe-app`** — допуск `arch:check` не сверен (§ 5.9), запасной путь назван.
- **Тексты без голоса:** новые строки — «ℹ️ Это дело уже решено.» (из spec), три заметки по коду участника, «заявки больше нет», `NOT_ACTIVE`; черновик tech-lead UI по образцу действующих.

### Решено без человека

| Вопрос | Выбранное | Как переиграть |
|---|---|---|
| `since` в договоре | необязателен; «Ждёт» — по `since`, «о ком» — по `who` | дёшево до Ф2: правка договора и сервиса |
| лежащие адреса с `decided*` | параметры уходят; беседа и ссылка падают в меню с заметкой платформы | средне: вернуть необязательные параметры в схему |
| «уже решено» заявки без исхода | «ℹ️ Это дело уже решено.» | дорого: нужна заявка платформе (перечитывание для заметки) |
| заметки участника по коду | 3 текста § 5.7, общие с `groupOutsiders` | дёшево: тексты |
| `ACCESS_DENIED` чтения дела | «дела нет» | дёшево |
| пояснение карточек Т1 | вторая фраза — в «что будет» | дёшево |
| «Ждёт: с сегодня» и у заявки | да — строка сервиса одна на все виды | дёшево: — |
| имена вкладов и вариантов | `groupJoinTask`, `groupOutsiderTask`, `questionnaireTask`; варианты — прежние имена действий | дорого после Ф2 (имена в снимках бесед) |
| место файла места | `tasks/shared/` (два хозяина с Ф2) | дёшево |
| тексты-хозяева | переезжают в `platform/ui` | — |

### Вопросы

- Менеджеру: нужна ли проверка новых текстов (§ 13, «Тексты без голоса») шляпой voice до реализации или на ревью фазы. *Ответ менеджера:* на ревью фазы — комната ревью надевает и шляпу voice (листы `node_modules/dmg-ui/docs/product/people/voice.md`, `docs/product/people/voice.md`); тексты дёшево править после.
- Менеджеру: план § 3 и «Контракты между слоями» говорят `since` без `?` — внести уточнение брифа в план. *Ответ менеджера:* внесено в план § 3 и «Контракты».
- Человеку — нет.

### Вердикты

- **tech-lead (UI):** согласен — место, экран, три вклада, переезд текстов, регистрация и генератор названы по путям; сервис без имён потребителей (критерий 5); D-DEBT-46 гасится целиком, включая `groupOutsiders`.
- **test-designer (UI):** замечание — кит `TaskCaseHost` не сверен `arch:check`; если он не ляжет в `fe-app`, тесты вкладов идут по запасному пути (§ 5.9) → исполнителю, первым шагом пачки. Остальное согласен: каждый критерий § 8 имеет случай (1 — гейт; 2 — Х-1…Х-4; 3–5 — команды; 7 — Е-1…Е-3; 8–9 — команды), пересмотр 62 тестов модуля — таблицей.
- **architect:** согласен — договор выдерживает Ф2–Ф6 и уведомление (`notice`, `since?`, `who?`, `given.refs` — тот же у события `task.opened`); связей модулей не добавляет (потребитель → сервис); правка D-OS-19 — § 5.11. Замечание — план § 3 уточнить по `since?` → менеджеру.
- **data-keeper:** согласен — формат записей домена не меняется; лежащие снимки, ссылки и кнопки прежнего показа разобраны по коду пакета (§ 10) и закреплены Е-1…Е-3; число затронутых бесед — не сверено, на решение не влияет.

## 14. Сдача

Исполнитель — комната реализации Ф1 (test-designer → developer, правка D-OS-19 — architect), 2026-12-15. Ритм — пачкой с характеризацией.

### Статус

Готово (коммит фазы `3a6a417b6`); правки до ревью — мутации, ответы tech-lead на «Сомнения» 2–3, параметры `_` в `test.each` — сделаны, не закоммичены. Открытых вопросов нет: «Сомнение» 1 — заявка `dmg-ui` у координатора.

### Что сделано (по деревьям)

- **Описание** (`platform/ui`): место `tasks/shared/task-kind.socket.ts` (договор § 5.1); экран `myTasks` — `params { page }`, `reads` 2, `data` `case`/`other`, `sockets` на `card.case`, действия `profile`/`prev`/`next`/`mainMenu`, без `primary` и `catches`, 10 примеров § 5.2; сторис — `leads` только профиль; вклады `streams/decide-group-join/group-join-task.plug.ts`, `streams/review-outsiders/group-outsider-task.plug.ts`, `questionnaire/fill-questionnaire/questionnaire-task.plug.ts` (§ 5.4); `sockets`/`plugs` в трёх модулях с маркерами `// gen:sockets`, `// gen:plugs`; тексты-хозяева: `GROUP_REQUEST_TEXTS.head` и `GROUP_OUTSIDER_NOTES` (`streams/shared/student-group-data.ts`), `WISH_PENDING_NOTE` (`courses/shared/wish-data.ts`), `QUESTIONNAIRE_WORDS` с подписью `course` (`questionnaire/shared/questionnaire-data.ts`); заметки `groupOutsiders` — на код (§ 5.7); реэкспорт в `index.ts`.
- **Код модуля**: `frontend/tasks/logic/src/view-my-tasks/my-tasks.scode.ts`, `my-tasks.types.ts` переписаны, `join-request-card.ts`, `outsider-card.ts`, `questionnaire-card.ts` удалены; коды вкладов `group-join-task.pcode.ts`, `group-outsider-task.pcode.ts`, `questionnaire-task.pcode.ts` (§ 5.5), записи `CodeLoader.plug` в `streamsCodes`, `questionnaireCodes`; `group-outsiders.scode.ts` — заметка по коду отказа; `frontend/streams/logic/src/shared/group-member-name.ts` (`GroupMemberName` вместо `NO_NAME`); тест-киты: `TasksTestSet` с условным вкладом `testCase` (ключ `test.case`), `TasksWorld` переписан под него; `TaskCaseHost` — `frontend/app/src/task-case-host.test-kit.ts`, вход `frontend/app/src/testing.ts`.
- **Канал**: `frontend/tasks/chat/src/view-my-tasks/my-tasks.view.ts` переписан (§ 5.3); `group-request.view.ts`, `course-wish.view.ts`, `questionnaire-continue.view.ts` берут тексты из `@o-scl/ui`; удалены `group-request-head.ts`, `wish-pending-note.ts`, `questionnaire-words.ts`; `frontend/tasks/chat/package.json` — без трёх `fe-*-chat`.
- **Оболочка**: список примеров `myTasks` в `runners/bot/src/ui/open-school-bot.preview.test.ts` (27 → 10) и `.snap`; e2e `runners/bot/tests/e2e/tasks.e2e.test.ts` — Х-1, Х-2, Х-4, Е-1…Е-3, шапка-граница.
- **Документы** (§ 9): D-OS-19 — по § 5.11 (architect, подпись «вклады вместо точки сбора, Т3 Ф1», 2026-12-15); D-DEBT-46 удалён; `platform/ui/docs/tasks.md` § 3–5; `platform/domain/docs/task.md:13`; `platform/ui/docs/index.md:7`; `platform/ui/docs/courses.md` (:25 и :43); `platform/ui/docs/streams.md` (:44 и :54); `platform/ui/docs/questionnaire.md:11`; `docs/product/path-principles.md:64`; `docs/guides/architecture/ui-module.md` § 2 и § 3 — `TaskCaseHost`; `docs/state/` — `bun run docs:gen`.
- **Генератор**: `gen socket tasks shared task-kind`, `gen plug …` ×3 с `--write`; руками — маркеры, договор и тексты, варианты, код вкладов (заглушки `TODO` заменены).
- **Граф** (`docs/state/index.md`): действий экрана 253 → 247; новые узлы — место 1, вклад 3, вариант вклада 6.

### Отступления от брифа

1. **`TaskRefs` не в контракте задач** (`platform/domain/src/task/contract.ts` — только `TaskOutcome` и UC), а домен фаза не трогает. В месте — своя схема `Refs` (`v.record(v.string(), v.string())`, `platform/ui/src/tasks/shared/task-kind.socket.ts`). Переиграть — экспорт `TaskRefs` из контракта задач.
2. **Е-3 — факт не «Действие сейчас недоступно.»**: ответ на кнопку без текста, новых сообщений нет, в лог — `error` «дефект беседы» (`chat-ui`, `kind: press`), решения нет, следующая команда работает. Закреплено тестом как есть; см. «Сомнения» 1.
3. **Критерий 3 не пуст**: 3 строки `runners/bot/tests/e2e/tasks.e2e.test.ts:436`–`438` — адрес прежней версии для Е-1, Е-2, который бриф сам требует в тесте. В `platform`, `frontend`, `docs/state` — пусто.
4. **Пример `long`** — свои длинные константы в Def задач, а не `LONG_STUDENT_NAME`/`LONG_NICK` потоков: импорт из `../../streams/` нарушил бы критерий 5. Строки нейтральные, не короче худшего вклада (анкета с длинным курсом); «что будет» — нейтральные: текст вклада заявки дал бы в `.snap` «получит сообщение», которое D-OS-22 ловит в `runners/bot/tests/e2e/mentoring.e2e.test.ts:122` (проверено: `arch:check` красный, после замены — 0).
5. **Удалены опустевшие `public.ts`** каналов `streams` и `questionnaire` и `./public` из их `package.json`: файла без экспорта в проекте нет (`ls frontend/*/chat/src/public.ts` — у остальных есть экспорт).
6. **`valibot` в `package.json`** `fe-streams` и `fe-questionnaire` (ARC-14: коды вкладов разбирают `refs` `v.safeParse`, как прежние классы видов в `fe-tasks`); новой библиотеки нет. `bun.lock` обновлён `bun install`.
7. **`NO_NAME` → класс `GroupMemberName`** (`frontend/streams/logic/src/shared/group-member-name.ts`), а не константа: ООП проекта; одна точка «имя или „без имени“» на экран и два вклада.
8. **Х-3**: заметка итога пришла головой вида в том же сообщении — ожидания по `last()` не правились; в `:303` правлено только имя теста («подана сегодня» → «с сегодня»), литерала в ожиданиях не было.
9. **`TaskCaseHost`**: двери сервиса (`profile`, `prev`, `next`) скрыты, `done` — бросок: `ScreenUnit` требует `done` у каждого перехода (`node_modules/dmg-ui/packages/core/src/runtime/screen-unit.ts:147`).
10. **Условный вклад `TasksTestSet`** — вариант-ссылка, а не решение: решения держат тесты вкладов, ссылке не нужен UC.
11. **Подпись «📚 Курс:»** — ключ `course` словаря `QUESTIONNAIRE_WORDS`, а не отдельная константа рядом.

### Проверки

- Характеризация до правок: Х-1, Х-2 и прежние 5 — `bun test runners/bot/tests/e2e/tasks.e2e.test.ts` 7 pass; Х-4 — 1 fail (красный по делу).
- Красные до кода: `group-join-task.pcode.test.ts` 0/18, `group-outsider-task.pcode.test.ts` 1/19, `questionnaire-task.pcode.test.ts` 0/13 (прошёл «прочий отказ — экран отказал»: заглушка gen бросает), Г-1 6 fail. Тесты кода экрана задач и представления **красными не прогонялись**: написаны до кода, первый прогон — после него.
- После кода: e2e задач 10/10; вклады 18/19/13; `my-tasks.scode.test.ts` 30; `my-tasks.view.test.ts` 5; `group-outsiders.scode.test.ts` 23; `bun test runners/bot/src/ui/` — 786 pass, 450 снимков.
- `bun run format` — без правок; `scripts/agent-gate.ts` под замком — зелёный, 29,0 с (8 шагов `ok`); `bun test` — 5813 pass, 0 fail (база 5833 на `911f9a9ed`: −17 снимков превью, остальное — пересмотр тестов `tasks`).
- `bun run docs:check`, `docs:links`, `bunx dmg-core docs --check`, `docs:gen:check` — ok; `bun run arch:check` — 0.
- Критерии § 8: 4 — `grep -rl "PlugDef.define" platform` — 3 файла, `SocketDef.define` — 1 (файлы новые, `git grep` их не видит до коммита); 5 — пусто; 9 — 0; D-DEBT-46 — «закрыта… запись удалена»; 3 — п. 3 отступлений.
- Мутации — менеджер после гейта (`3a6a417b6`), разбор — «Мутации» ниже.
- **Правки до ревью** (2026-12-15): `my-tasks.view.test.ts` 5 → 12 (раскладка, шапка, имя «о ком», дни дела без карточки); тесты «прочий отказ чтения» трёх вкладов ждут бросок вклада — сообщение в `kit.faults` (`<вклад>: отказ чтения … SERVER_INTERNAL`), не любой; таблицы `test.each` без параметров `_` — строки-объекты, имя теста — `$поле` (вклады ×3, `my-tasks.scode.test.ts` ×3, Г-1); `docs/guides/architecture/frontend.md` § 1 — `TaskCaseHost`. Выжившие проверены руками до прогона мутатора: каждая из 17 правок кода валит свой тест (14 — `my-tasks.view.test.ts`, 3 — тесты вкладов). Вклады 18/19/13, `my-tasks.scode.test.ts` 30, Г-1 файл 23 — без изменения числа; `bun test frontend/tasks frontend/streams frontend/questionnaire` — 768 pass; `bun run format` — 3 файла (перенос строк); `scripts/agent-gate.ts` под замком — зелёный, 28,2 с (8 шагов `ok`, в том числе `arch:check` — D-OS-22 по новым тестам канала).

### Мутации

`dmg-core mutate --base a67cd893a` на `3a6a417b6` (менеджер): 106 мутантов, 86 убито, 17 выжило, 3 отсеяно типами; строка — `work/works/2026-12-13-tasks-mentor/mutations.md` («Ложных» 0, «Пробелы» 17). Все 17 — по делу, закрыты тестом уровня-владельца до ревью.

| Место | Мутант | По делу / шум | Чем закрыт |
|---|---|---|---|
| `group-join-task.pcode.ts:57` | текст броска → `''` | по делу: тест принимал любой бросок, и заглушку gen («Сомнение» 3) | `faultsOf(kit)` — сообщение броска вклада |
| `group-outsider-task.pcode.ts:57` | то же | по делу, то же | то же |
| `questionnaire-task.pcode.ts:66` | то же | по делу, то же | то же |
| `my-tasks.view.ts:49` | шапка → `''` | по делу: «k из N» не проверял ни один тест канала | «шапка — номер дела с единицы и счёт дел» |
| `my-tasks.view.ts:49` | вызов шапки убран | по делу, то же | то же |
| `my-tasks.view.ts:67` | `about !==` → `===` | по делу: абзац «о ком» без «Ждёт» не проверялся | раскладка «только о ком» |
| `my-tasks.view.ts:67` | `waiting !==` → `===` | по делу: «Ждёт» без «о ком» | раскладка «только «Ждёт»» |
| `my-tasks.view.ts:67` | `\|\|` → `&&` | по делу, оба случая выше | обе раскладки |
| `my-tasks.view.ts:68` | разрыв перед абзацем сервиса убран | по делу: разрывы абзацев не проверялись | раскладка (`¶`) |
| `my-tasks.view.ts:82` | `> 0` → `>= 0` (разрыв без вариантов) | по делу: лишний хвостовой разрыв в тексте вида; Telegram его срежет, но текст вида — общий для каналов | раскладка «ни о ком, ни «Ждёт», ни вариантов» |
| `my-tasks.view.ts:84` | `at > 0` → `>= 0` (лишний перенос перед первым вариантом) | по делу: лишняя пустая строка | раскладка (вариант сразу после `¶`) |
| `my-tasks.view.ts:85` | строка варианта убрана | по делу: строки «подпись — что будет» в канале не проверялись | раскладка (`variant 0`, `variant 1` по `PlugLines.variants`) |
| `my-tasks.view.ts:91` | имя «Кто:» → `''` | по делу: имя человека дела не проверялось | «👤 Кто: — имя человека дела; профиля нет — «Без имени»» |
| `my-tasks.view.ts:91` | строка «Кто:» убрана | по делу | раскладка (`who`) |
| `my-tasks.view.ts:95` | перенос перед ником убран | по делу: ник лип к имени | раскладка (`nick` своей строкой) |
| `my-tasks.view.ts:96` | ник убран | по делу | раскладка, профиль без ника — без `nick` |
| `my-tasks.view.ts:109` | `N дн.` дела без карточки → `''` | по делу: проверялось только «меньше суток» | «дело без карточки — «Ждёт» в днях» |

**Почему не ловили тесты представления.** `my-tasks.view.test.ts` сознательно проверял только «то, чего снимок не различает», а раскладку и тексты отдавал снимкам примеров `myTasks`. Снимки лежат в `runners/bot` (`open-school-bot.preview.test.ts`) и в набор тестов мутанта канала не входят — уровень-владелец (пакет канала задач) раскладку не держал вовсе; снимок вне набора — пробел, а не шум. Новые тесты держат смысл без повтора снимка (D-OS-22): роль строки по тексту показа из данных теста, значку строки сервиса и `PlugLines.variants`; из литералов — только короткие (` · 2 из 5`, ` 4 дн.`) и эхо входа (имя `ALIYA`). Тесты вкладов «прочий отказ» проверяли только `refused`: любой бросок, включая заглушку gen, — зелёный.

### Места правки по признаку

Повторены три команды § 2 (`git grep` — плюс `grep -r` по новым файлам). Остались:
- признак 1 — «строка итога» экранов заявок `groupRequest`, `enrollmentRequest` и `group-outsiders.view.ts` (свои, не карточка «Моих задач»), `docs/decisions.md:417` (подпись «вместо точки сбора»), строки адреса прежней версии в e2e;
- признак 2 — новые формулировки (`docs/decisions.md:412`, `platform/domain/docs/task.md:13`, `platform/ui/docs/tasks.md:39`);
- признак 3 — пусто.
- Не правлено: `docs/decisions.md:253` (уточнение D-OS-8: «одношаговое решение — действия экрана „Мои задачи“ на UC владельца») — верно и сейчас (варианты вклада — действия экрана сервиса), вне § 9. `docs/guides/architecture/frontend.md` § 1 — `TaskCaseHost` добавлен в помощники `@o-scl/fe-app/testing` и в исключения «`fe-app` не знает модулей» (ответ tech-lead на «Сомнение» 2).

### Крайние случаи и лишние тесты

Крайние случаи — все из § 7: у каждого вклада показ, «дела нет» по статусу, по `NOT_FOUND`/`ACCESS_DENIED`, `refs` не по схеме, дефект чтения, профиль/курс нет или отказ, каждый вариант с входом и без, каждый код отказа у каждого варианта; у сервиса — пусто, за краем, `who` без `since` и наоборот, оба нет, зона, «дела нет» первым/последним/подряд/единственным, вид без вклада, видимость и двери. Добавлено сверх: «о ком без момента» и «момент без о ком» — независимость полей (§ 5.1). Лишних нет: каждый тест вклада защищает свою ветку `load` или карту кода; таблицы `test.each` — коды × варианты, потому что заметка своя у пары.

### Удалённые и слитые тесты

| Что защищал | Где покрыто или почему не нужно |
|---|---|
| `my-tasks.scode.test.ts` — открытие, пусто, за краем | С-1 («открытие»), карточка заявки — П-З1 |
| закрытый чат подавшего и участника, профиля нет, отказ профилей | «о ком дело» (условный вклад), один раз |
| карточка без сведений: заявка не прочитана → дни от задачи | поведения нет (§ 3): сбой чтения — дефект, П-З6/П-У6/П-А3 |
| дни по зоне | «дни ожидания по зоне места» |
| незнакомое дело, `refs` не по схеме | С-7; `refs` — П-З7, П-У6, П-А3 |
| строка итога (исход, человек, «уже», без профиля, нет строки) | заметки `done` — П-З2/П-З3/П-У2/П-У3, «без имени» — П-З4/П-У6; «уже решено» — П-З8, П-У5; чтение исхода после нажатия — механизма нет |
| задача решённого ещё открыта (заявка, участник, анкета) | С-6 + «дела нет» по статусу П-З5, П-У4, П-А3 |
| решение на карточке: входы UC, шаг слова, подтверждение | П-З2, П-З3, П-У2, П-У3 |
| перехват «уже решено» → адрес с признаком | П-З8, П-У5 (заметка вместо адреса) |
| какие действия видны (по виду карточки) | С-8 на условном вкладе; видимость вариантов — пакет |
| двери, «Профиль» участника | С-9 |
| карточка анкеты: курс, без курса, отказ курса, `refs`, две анкеты | П-А1, П-А2, П-А3; «два дела одного вида» — сервис |
| «Продолжить»/«Прервать», `NOT_ACTIVE` молча | П-А4, П-А5, П-А6 (теперь заметка) |
| действия у анкеты | не нужен: варианты вклада видит пакет |
| `my-tasks.view.test.ts` — ник, «Без имени», «✉️» | В-4; «Без имени» — снимок `noProfile` |
| «подана/вошёл сегодня», без момента | В-3; «без момента» — поведения нет |
| дело без карточки | снимок `other` + В-3 («меньше суток») |
| анкета: пояснение без курса, ряд кнопок | П-А2 (тексты показа), В-2 (ряд) |
| «уже не ждёт» без слова «основание» | П-У5 и Г-1 (тексты заметок по коду) |
| `group-outsiders.scode.test.ts` — два теста `NOT_OUTSIDER` (exclude, keep) с перечитыванием | Г-1 — таблица 3 кода × 2 действия; перечитывание после решения держат тесты `done` того же файла |
| снимки 27 прежних примеров `myTasks` | 10 новых снимков § 5.2; тексты видов — тесты кода вкладов |

### Правки после ревью (ревью `reviews/f1-review.md` на `11f57f6a3`, решения tech-lead, 2026-12-15)

- **R1.** `frontend/tasks/chat/src/view-my-tasks/my-tasks.view.ts`: ряд вариантов вклада (`DECIDE`) — первым. Пакет кладёт варианты вклада в `kit.options` после действий экрана, а `ViewRows.join` ставит ряд на место первого из них, поэтому представление переставляет ряд само; лист канала пакета разрешает представлению переставлять варианты (`node_modules/dmg-ui/docs/guides/channel-package-view.md:18`). Заявка в пакет не нужна. Порядок клавиатуры: решения, «👤 Профиль», листание рядом, «↩️ Главное меню», как на `a67cd893a` (`.snap:3593`). В-2 (`my-tasks.view.test.ts`) — варианты подаются в порядке пакета (`profile`, `prev`, `next`, `mainMenu`, затем варианты), тест ждёт их первым рядом; комментарий файла про ряды исправлен.
- **R3 — тест на R1.** `runners/bot/tests/e2e/tasks.e2e.test.ts`: в живых карточках трёх вкладов проверяются ряды клавиатуры (`rowsOf` рядом с `labelsOf`: `labelsOf` склеивает ряды и первый ряд не различает). Заявка — `[[Принять, Отклонить], [Профиль], [Главное меню]]`, участник — `[[Исключить, Оставить], [Профиль], [Главное меню]]`, анкета — `[[Продолжить, Прервать], [Главное меню]]`. Листания в этих карточках нет: в мире одно дело, его порядок держит В-2. До правки R1 все три теста красные: получено `[[Профиль], [Главное меню], [решения]]`, у анкеты — `[[Главное меню], [решения]]`. Литералы `PROFILE`, `MAIN_MENU` вынесены в константы файла.
- **R2.** `group-outsider-task.pcode.test.ts`: тест «профиля нет» стал таблицей, как у заявки: «профиля нет» и «отказ чтения профилей» → «без имени». Флаг `profile` у `kitOf` убран: ответ подменяет тест. Ветка — `group-outsider-task.pcode.ts:62` (в ревью указана `:130`). Без проверки `users.ok` новая строка красная — проверено правкой руками.
- **V2.** `group-join-task.plug.ts:27` — «ℹ️ Решать уже не нужно: заявка не найдена.»; `GROUP_OUTSIDER_NOTES.notFound` (`student-group-data.ts:93`) — «ℹ️ Решать уже не нужно: {name} — участник группы не найден.». Ожидания тестов вкладов и Г-1 обновлены; `docs/state` пересобран (`groupOutsiders.md`). Снимков с этими заметками нет: `bun test runners/bot/src/ui/` — 786 pass, 450 снимков, без изменений. Таблицы § 5.4 и § 5.7 этого брифа остались с прежними словами: это заказ, не текущее состояние.
- **V1** не трогал: текст из утверждённой spec, вопрос Нурболату.
- **Проверки:** `my-tasks.view.test.ts` 12; вклады 18/20/13 (участник +1); e2e задач 10/10, из них 3 — с рядами клавиатуры; `bun test frontend/tasks frontend/streams frontend/questionnaire platform/ui` — 771 pass; `bun test runners/bot/src/ui/` — 786 pass; `bun run format` — без правок; `scripts/agent-gate.ts` под замком — зелёный, 29,1 с (8 шагов `ok`).

### Ответы tech-lead на «Сомнения» 1–3 (менеджер в шляпе tech-lead UI, 2026-12-15)

1. **Лежащая кнопка прежнего показа «Моих задач» — без ответа человеку и `error` «дефект беседы» в логе.** Принцип школы — «Кнопка прошлого сообщения, по коду которой живого места не найти, отвечает «Кнопка устарела.»» (`docs/product/path-principles-chat.md`); здесь экран жив, а действия с таким именем больше нет — это пробел `dmg-ui`, а не проекта. Решение: кандидат заявки `dmg-ui` «неизвестное действие живого экрана → «Кнопка устарела.»» — подаёт координатор; до ответа — как есть, тест Е-3 закрепляет факт, строка в проверку выпуска. Отступление 2 принято.
2. **`TaskCaseHost` в `fe-app` знает `tasks` по имени** — принято: только вход `testing`, `arch:check` и NM-01 зелёные, три копии кита у владельцев — дубль. Лист `docs/guides/architecture/frontend.md` § 1 дополнить строкой о ките (хвост сдачи) — в правках после ревью.
3. **Тесты «прочий отказ чтения — экран отказал» не отличают бросок по коду** — усилить: ожидание кода отказа (или его текста), не любой бросок; правка test-designer — в правках после ревью.

Остальные отступления (1, 3–11) приняты: каждое — с причиной и проверкой в сдаче.

### Сомнения для ревьюера

1. **Лежащая кнопка прежнего показа пишет `error` в лог** (Е-3): каждое нажатие — «дефект беседы». Мешает: ложные ошибки в логе после выкатки, пока живут старые сообщения. Альтернатива — заявка `dmg-ui`: ссылка на действие, которого нет в Def, — «кнопка устарела», а не дефект. По ответу tech-lead — кандидат заявки `dmg-ui` («неизвестное действие живого экрана → «Кнопка устарела.»»), подаёт координатор; до ответа Е-3 закрепляет факт, строка — в проверку выпуска.
2. **`TaskCaseHost` в `fe-app` знает модуль `tasks` по имени** — принято tech-lead; `frontend.md` § 1 дополнен.
3. **Тесты «прочий отказ — экран отказал»** — закрыто по ответу tech-lead: ждут сообщение броска вклада в `kit.faults` (с кодом отказа чтения), заглушка gen и чужой бросок — красные.
4. Профиль читают и вклад (имя заметки), и сервис («о ком») — 4 чтения на страницу (риск § 13); оставлено, как решено.

### Хвосты

- § 5.1 брифа: «`TaskRefs` — из `@o-scl/domain/task/contract`» — такого экспорта нет (отступление 1).
- § 10 брифа (data-keeper): кнопка прежнего показа — не `unavailable`, а «дефект беседы» (отступление 2); черновик слова прежнего показа не проверялся.
- `frontend/streams/logic/src/review-outsiders/group-outsiders.scode.test.ts:171` — параметр `_` в `test.each` «личный чат … — directClosed у строки» — до фазы (`a67cd893a:…:160`), не мой; не правил. Правка — как в `my-tasks.scode.test.ts` «о ком дело» (строки-объекты, `$when`).
- bun 1.4.4: `$поле` в имени `test.each`, за которым сразу не-ASCII знак (`«$variant»`), печатается битым — в именах после `$поле` пробел или ASCII.
- Е-1: остановка бота дописывает снимок беседы на диск — правка снимка в тесте возможна только между остановкой и стартом (`rewriteSnapshot` делает перезапуск дважды); в `BotWorld` нет раздельных `stop`/`start`.
