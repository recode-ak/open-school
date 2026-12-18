# Бриф Ф1 «Старт»

**Вход:** [spec.md](../spec.md) — SC-1, SC-2, SC-3, SC-6 (часть `startDue`), SC-7; критерии К-1…К-7, К-13 (запуск), К-15/К-16 для `startDue`, К-17; модель — § 4. [plan.md](../plan.md) — §§ 1, 3, 4 «Ф1». Факты кода — [reviews/facts.md](../reviews/facts.md). Режим — новое поведение. Образцы текста утверждены человеком: формулировки — дословно из spec, сдвиг — стоп.

**Навыки:** домен и прикладной — `node_modules/dmg-core/docs/guides/index.md`; UI и каналы — `node_modules/dmg-ui/docs/guides/index.md`; правила проекта — `docs/guides/architecture/rules.md`; команды — `docs/guides/ops/commands.md`. Код — классы с ответственностью и API, типы — в `*.types.ts`. `biome check` и `tsc --noEmit` не глушить.

## Контракт

### Домен (`platform/domain/src/stream`)

- **`StreamEvents.launched`** `{ streamId }` — «Поток запущен». Повод: сообщение студентам, закрытие дела «пора запустить». Выпускает `StreamAr.activate` в своём переходе (сейчас `() => ok()`), один раз на поток. `ActivateStreamUcDef.emits: [StreamEvents.launched]`.
- **`StreamEvents.startRescheduled`** `{ streamId }` — «Дата старта перенесена». Выпускает правка потока (`StreamAr.edit`) только при фактической смене `startDate` (новое ≠ прежнее); повод — закрыть дело. `EditStreamUcDef.emits` дополняется.
- **`StreamAr.isStartDue(day: SchoolDay, at: Timestamp): boolean`** — «пора»: поток в наборе (`isEnrolling`) и `at` не раньше **момента «пора»** — первого момента с временем UTC `START_DUE_AT` (04:00 UTC, 09:00 по школе в UTC+5), не раньше начала дня старта по зоне школы (`SchoolDay.startOf`). Одно знание на расписание задания и правило: константа `START_DUE_AT = { hour: 4, minute: 0 }` (UTC, образец `INACTIVITY_SWEEP_AT`, D-90: расписания — в UTC, местное время — в комментарии) — её берут и `schedule` задания, и правило. Так задание в свой первый прогон в день старта видит «пора», а сверка раньше него — «не пора» в любой зоне школы (возражение 1 проверки плана). Правило — у агрегата; задание, сверка, реакция и признак `getStream` его не повторяют.
- **Вид дела** `STREAM_TASK_KINDS.startDue = 'stream.startDue'`, `StreamTaskRefs.startDue = { streamId }`, типы в `stream-tasks.types.ts`, конверт **`StartDueTask.of({ streamId }, mentorId)`** — ключ `streamId`, исполнитель — ментор потока (образец `outcome-due-task.ts`).
- **Задание `noticeStreamStarts`** (Def в `stream/job/`): `schedule: { kind: 'dailyAt', ...START_DUE_AT }` (комментарий — «09:00 по школе в UTC+5», как у `notice-lingering-requests.job.ts`), `scans: [StreamArDef]`, `calls: [OpenTasksUcDef]`, `emits: []`. Описание — что громко и почему без повторов. Громкое открытие из задания — уточнение D-OS-19 («Job владельца … зовёт `syncTasks`»): появление дела — наступление времени, а не событие; строку в D-OS-19 правит architect на шаге «Знание оседает» (план § 1) — в Ф1 только JSDoc со ссылкой.
- **Сверка `syncStreamTasks`** (Def в `stream/job/`): `interval` сутки, `runAtStart: true`, `scans: [StreamArDef]`, `calls: [SyncTasksUcDef]`, `emits: []`. В Ф1 — один вид `startDue`: потоки в наборе с `isStartDue`, `since` — момент «пора» (в карточке «⏳ Ждёт: с 1 сент.»). Конверт — тот же `StartDueTask` (D-OS-19 п. 2: реакция и сверка — из одного конверта).
- **Реакция `closeStartDueTask`** (`stream/er/`): `on: [StreamEvents.launched]`, `calls: [CloseTasksUcDef]`, исход — `done` (дело сделано; проверь словарь исходов `closeTasks`).
- **Реакция `syncStartDueTask`** (`stream/er/`): `on: [StreamEvents.startRescheduled]`, `calls: [OpenTasksUcDef, CloseTasksUcDef]`: по новому старту «пора» — `openTasks` с `quiet: true` (дату правил человек сам или организатор; дело с новым временем — в «Моих задачах»), не «пора» — `closeTasks` с исходом `cancelled` (SC-1 шаг 3, К-3).
- **Признаки «пора» в `getStream`** (D-72: экран не пересчитывает): `startDue?: 'today' | 'past'` — есть, только когда `isStartDue`; `today` — день старта сегодня, `past` — прошёл (заголовок «Старт … был …», К-4). Вопрос агрегата — рядом с `isStartDue`. `canActivate` в выводе уже есть.
- **Получатели `streamLaunched`.** Query «учащиеся потока» (записи «учится» этого потока, `userId` без повторов), `callers: ['system']`, `allowAll`; форма — как `ListTopicWarningRecipientsUcDef`. Есть подходящий query — взять его и записать, какой.

### Прикладной (`backend/stream`)

- `ActivateStreamUc`, `EditStreamUc` — события идут из агрегата (UoW). Новой логики в UC нет.
- `NoticeStreamStartsJob`: `streams.findAll({ status: 'enrollment' })` → `isStartDue(day, now)` → `job.forEach` → `this.call(OpenTasksUcDef, { kind, ...StartDueTask.of(...) })` без `quiet`.
- `SyncStreamTasksJob`: то же отбором → `syncTasks` (тихо).
- `CloseStartDueTaskEr` — `closeTasks` по виду и ключу `streamId` (образец `close-outcome-due-task.er.ts`); `SyncStartDueTaskEr` — читает поток, по `isStartDue` открывает тихо или закрывает.
- Query получателей.
- **Регистрации** (найди все места по образцу `outcomeDue` и `openOutcomeDueTask` — `grep -rn OutcomeDue platform backend frontend runners`): Def — модуль домена `platform/domain/src/stream/stream.module.ts` (UC, ER, Job), экспорт — `contract.ts` и `index.ts`; реализации — `backend/stream/src/stream.module.ts`; UI — `platform/ui/src/streams/streams.ui-module.ts` (уведомление, вклад), коды — `frontend/streams/logic/src/streams-codes.ts` (`CodeLoader.plug`, `ncode`), виды — `frontend/streams/chat`.

### UI

- **Уведомление `streamLaunched`** (`platform/ui/src/streams/manage-stream/`; образец — `enrollment-approved.notification.ts` и его вид). `event: StreamEvents.launched`, получатели — query выше, `reads: [GetStreamUcDef]`, `links: () => [{ screen: StudyHubScreenDef, label: '🎓 Начать учёбу' }]`. Текст (вид в `frontend/streams/chat`):

  ```
  🚀 Поток «{streamTitle}» начался — первый шаг уже ждёт тебя.

  🎓 Начать учёбу — первый шаг и программа модуля.
  ```

  Строку кнопки собрать через `EnrolledButtonsText` (без группы) или прямо — без повтора подписи (подпись — из `linkLabel`). **Название потока — обязательное**, как у `streamCompleted` (варианта «без названия» в spec нет — не придумывать). **Код уведомления** (`streamLaunched.ncode.ts`, образец `enrollment-approved.ncode.ts`): ссылка «🎓 Начать учёбу» ведёт в «Мою учёбу» с записью этого потока (по payload; D-UI-183).
  Примеры: обычный, «Длинное название», «Спецсимволы MarkdownV2» (как у `streamCompleted`).
- **Плаг `startDueTask`** (место «вид дела» `TaskKindSocketDef`, ключ `STREAM_TASK_KINDS.startDue`; рядом с карточкой потока, `platform/ui/src/streams/…`, код — `frontend/streams/logic`). Образцы: `outcome-due-task.plug.ts` (+ `.pcode.ts`) и `enrollment-request-task.plug.ts` (вариант `uc` + `confirm` + `catches`). Читает `getStream` (название, старт, `canActivate`, `startDue`) и `getStreamMembers` (число записанных — как `studentsCount` на карточке). **Дела нет**, если `canActivate` ложно или `startDue` нет — ветвления по `status` нет (D-72). Отказ чтения — как у `outcomeDueTask` (D-OS-19 п. 3). Устаревшее дело (поток уже запущен другим) — `catches: [StreamErrors.NOT_ENROLLING]` у «Запустить», заметка итога — как у «уже решено» соседних вкладов; текст заметки — `label` ошибки как есть. Тексты (SC-1):
  - title: `🚀 Сегодня старт потока «{streamTitle}» — поток ещё не запущен`; день старта прошёл — `🚀 Старт потока «{streamTitle}» был {день} в {время} — поток ещё не запущен` (`{день}` — «1 сент.», как `⏳ Ждёт`);
  - итог «Запустить» при 0 записанных — `🚀 Поток «{streamTitle}» запущен.`;
  - lines: `Студенты записаны и ждут начала. Запустишь — набор закроется, каждый получит первый шаг и сообщение, что поток начался. Если старт сдвигается, поменяй дату на карточке потока.` При 0 записанных первая фраза — `Записанных пока нет — можно запустить поток или перенести дату.`;
  - сведения: `📅 Старт: 01.09.2026 в 19:00 (UTC+5)`, `👥 Записано: 8`; `⏳ Ждёт` — из `take.since`; `who` нет;
  - notice («Новое дело», без точки в конце): `сегодня старт потока «{streamTitle}» в {время} — поток ещё не запущен`;
  - варианты: `🚀 Запустить` — `uc: ActivateStreamUcDef`, `confirm` — тот же, что на карточке (вынести в общий константный объект, не копировать), effect — `набор закроется, студенты получат первый шаг и сообщение о старте; вернуть поток в набор нельзя`, итог — `🚀 Поток «{streamTitle}» запущен — студенты получили первый шаг и сообщение.`; `📋 К потоку` — `to: StreamCardScreenDef`, effect — `карточка потока: студенты, правка даты`.
- **Подтверждение запуска** (`stream-card.screen.ts`, `activate.confirm.description`): `Набор закроется, студенты получат первый шаг и сообщение, что поток начался. Вернуть поток в набор нельзя.`
- **Хаб** (`frontend/learning/chat/src/my-study/study-hub.view.ts`, `STATE_TEXTS.waiting`): `⏳ Поток ещё не начался. Когда ментор его запустит, тебе придёт сообщение — занятия откроются сразу.`

Где форма образца не ложится (как строится итог варианта, где строка «Ждёт» с датой) — делай как у ближайшего дела Т3 и запиши отклонение. Текст сверх spec не придумывай: нет образца — стоп и менеджеру.

## Случаи для тестов (test-designer)

Красный — до кода, запуском; «чем падает» — в отчёте.

1. `activate` выпускает `launched` один раз; повторный `activate` отказывает без события.
2. `edit` со сменой `startDate` выпускает `startRescheduled`; тот же старт или правка без старта — без события.
3. `isStartDue`: день до старта — нет; день старта до 09:00 школы — нет, с 09:00 — да (и когда старт в 08:00, и в 19:00); день после — да; поток не в наборе — нет; граница дня — по зоне школы (старт 00:30 по школе = 19:30 UTC накануне).
4. `StartDueTask.of` — ключ, refs, исполнитель.
5. Задание: в наборе и «пора» — `openTasks` без `quiet`; не наступил, идёт, завершён — нет; сбой одного потока не останавливает другие.
6. Сверка: те же потоки → `syncTasks`, пустой список тоже сверяется.
7. Реакции: `launched` → `closeTasks(startDue, streamId)`; `startRescheduled` — «пора» → `openTasks` тихо, не «пора» → `closeTasks`.
8. Получатели: учащиеся этого потока; ушедшие до старта, заявки, другие потоки — нет; поток без первого шага — пусто (К-7).
9. Уведомление: текст, кнопка «🎓 Начать учёбу» → «Моя учёба»; без названия.
10. Плаг: показ в наборе в день старта; «был …» после; 0 записанных; не в наборе или день не наступил — дела нет; отказ чтения — как у `outcomeDueTask`; «Запустить» вызывает `activateStream` с подтверждением; «К потоку» — карточка.
11. Снимки бота: уведомление (3 примера), карточка дела (3), «Новое дело», хаб в наборе. Разница до `-u` — показать в отчёте; сверх SC — стоп. **Подтверждение запуска в снимках бота нет** — его держит `docs/state` (`bun run docs:gen`, проверка `docs:gen:check`); плюс тест кода карточки, что `activate.confirm.description` — новый текст (К-13), и тест вклада — тот же объект подтверждения.
13. Признаки `getStream`: `startDue` нет до «пора», `today` в день старта после момента «пора», `past` назавтра; не в наборе — нет; гость — как остальные поля.
14. Устаревшее дело: «Запустить» при уже запущенном — `NOT_ENROLLING` пойман, заметка, «Мои задачи» перечитаны.
15. Адрес ссылки уведомления — «Моя учёба» с записью этого потока.
16. Не тронуто: `git diff main --stat -- platform/domain/src/task backend/task` пуст; схема `StreamState` и `StudentState` не менялась (`git diff main -- '*stream.state.ts' '*student.state.ts'` пуст).
12. e2e — `runners/bot/tests/e2e/stream-lifecycle.e2e.test.ts` (там запуск): после запуска студент получает «поток начался» — по образцу соседних шагов, без новой обвязки.

## Риски

- **Доставка.** Уведомления идут через выходной ящик в процессе: процесс упал между записью потока и доставкой — «поток начался» теряется, сверки для него нет (свойство платформы для всех уведомлений; не чиним, строка в итог).
- **Перезапуск около 04:00 UTC.** Сверка при старте (`runAtStart`) после момента «пора» откроет сегодняшнее дело тихо, а пропущенный прогон задания «Новое дело» не пошлёт. Риск — минуты в сутки; не чиним, строка в итог.
- **Живые данные.** Первая сверка на проде пишет дела в `task/tasks.json` (C-DEBT-91) — счёт на проде скриптом только чтения до выкатки (plan § 5); откат безопасен — неизвестный вид «Мои задачи» пропускают (проверь и запиши, где это видно).

## Границы и документы

- Старые тексты — поиском по дереву, не по памяти: `grep -rn "студенты получат первый шаг. Вернуть" --exclude-dir=node_modules .` и `grep -rn "занятия откроются со стартом" --exclude-dir=node_modules .` — правятся в коде, тестах и листах (`docs/`), кроме `CHANGELOG.md` и `work/archive/`. Отказ `STREAM_NOT_STARTED` (тот же текст) — **не трогать** (spec SC-7).
- Правила проекта — по ID из `docs/guides/architecture/rules.md`; проверка красная — `bunx dmg-core docs show <ID>`.
- Документы состояния — `bun run docs:gen` после кода; разница в `docs/state/` — в коммит.
- Мутации — `bunx dmg-core mutate --report` по изменённому коду каждого слоя (как `work/archive/2026-12-17-study-pause/mutations.md`): строки — в `mutations.md` работы, «Ложных» и «Пробелы» — при сдаче; выживший по делу мутант — тест.

## Сдача

- `bun run check` — pass. Время и число тестов — в отчёт (база — 7032 теста, 44 с).
- Убыль тестов — списком «что защищал → где покрыто».
- Отклонения от брифа — списком с причиной.
- Коммиты в ветку `stream-signals`: слоями (домен, прикладной, UI) или одним — на усмотрение. Сообщения на русском, с строкой `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push нет.

## Стоп и вопрос менеджеру

- Текст сверх образцов spec, сдвиг снимков сверх SC.
- Новое поле в записях потока или студента, миграция.
- Новая связь модулей (кроме уже существующих вызовов модуля задач).
- Нехватка `dmg-core`/`dmg-ui` — черновик заявки в `work/works/2026-12-18-stream-signals/requests/`, стоп.
- `node_modules` не править; деструктивный git — нет; `data/` — не трогать (seed — только `DB_DIR=./data/fixtures`).
