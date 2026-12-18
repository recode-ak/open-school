# Бриф Ф1 «Старт»

**Вход:** [spec.md](../spec.md) — SC-1, SC-2, SC-3, SC-6 (часть `startDue`), SC-7; критерии К-1…К-7, К-13 (запуск), К-15/К-16 для `startDue`, К-17; модель — § 4. [plan.md](../plan.md) — §§ 1, 3, 4 «Ф1». Факты кода — [reviews/facts.md](../reviews/facts.md). Режим — новое поведение. Образцы текста утверждены человеком: формулировки — дословно из spec, сдвиг — стоп.

**Навыки:** домен и прикладной — `node_modules/dmg-core/docs/guides/index.md`; UI и каналы — `node_modules/dmg-ui/docs/guides/index.md`; правила проекта — `docs/guides/architecture/rules.md`; команды — `docs/guides/ops/commands.md`. Код — классы с ответственностью и API, типы — в `*.types.ts`. `biome check` и `tsc --noEmit` не глушить.

## Контракт

### Домен (`platform/domain/src/stream`)

- **`StreamEvents.launched`** `{ streamId }` — «Поток запущен». Повод: сообщение студентам, закрытие дела «пора запустить». Выпускает `StreamAr.activate` в своём переходе (сейчас `() => ok()`), один раз на поток. `ActivateStreamUcDef.emits: [StreamEvents.launched]`.
- **`StreamEvents.startRescheduled`** `{ streamId }` — «Дата старта перенесена». Выпускает правка потока (`StreamAr.edit`) только при фактической смене `startDate` (новое ≠ прежнее); повод — закрыть дело. `EditStreamUcDef.emits` дополняется.
- **`StreamAr.isStartDue(day: SchoolDay, at: Timestamp): boolean`** — «пора»: поток в наборе (`isEnrolling`) и `at` не раньше 09:00 по школе в день старта (начало дня старта по `SchoolDay` + 9 ч). Час — константа рядом с расписанием задания (образец `INACTIVITY_SWEEP_AT`; 04:00 UTC = 09:00 школы). Одно правило для задания, сверки, реакции и признака `getStream` — иначе сверка в произвольный час откроет дело тихо до 09:00 и «Новое дело» потеряется (возражение проверки spec). Имя и форма — на усмотрение, решение — у агрегата.
- **Вид дела** `STREAM_TASK_KINDS.startDue = 'stream.startDue'`, `StreamTaskRefs.startDue = { streamId }`, типы в `stream-tasks.types.ts`, конверт **`StartDueTask.of({ streamId }, mentorId)`** — ключ `streamId`, исполнитель — ментор потока (образец `outcome-due-task.ts`).
- **Задание `noticeStreamStarts`** (Def в `stream/job/`): `dailyAt` 04:00 UTC (09:00 школы — комментарий как у `notice-lingering-requests.job.ts`), `scans: [StreamArDef]`, `calls: [OpenTasksUcDef]`, `emits: []`. Описание — что громко и почему без повторов.
- **Сверка `syncStreamTasks`** (Def в `stream/job/`): `interval` сутки, `runAtStart: true`, `scans: [StreamArDef]`, `calls: [SyncTasksUcDef]`, `emits: []`. В Ф1 — один вид `startDue`: потоки в наборе с `isStartDue`, `since` — начало дня старта (или момент `startDate` — выбери и запиши; в карточке «⏳ Ждёт: с 1 сент.»).
- **Реакция `closeStartDueTask`** (`stream/er/`): `on: [StreamEvents.launched]`, `calls: [CloseTasksUcDef]`.
- **Реакция `syncStartDueTask`** (`stream/er/`): `on: [StreamEvents.startRescheduled]`, `calls: [OpenTasksUcDef, CloseTasksUcDef]`: по новому старту «пора» — `openTasks` с `quiet: true` (дату правил человек сам или организатор; дело с новым временем — в «Моих задачах»), не «пора» — `closeTasks` (SC-1 шаг 3, К-3).
- **Получатели `streamLaunched`.** Query «учащиеся потока» (записи «учится» этого потока, `userId` без повторов), `callers: ['system']`, `allowAll`; форма — как `ListTopicWarningRecipientsUcDef`. Есть подходящий query — взять его и записать, какой.

### Прикладной (`backend/stream`)

- `ActivateStreamUc`, `EditStreamUc` — события идут из агрегата (UoW). Новой логики в UC нет.
- `NoticeStreamStartsJob`: `streams.findAll({ status: 'enrollment' })` → `isStartDue(day, now)` → `job.forEach` → `this.call(OpenTasksUcDef, { kind, ...StartDueTask.of(...) })` без `quiet`.
- `SyncStreamTasksJob`: то же отбором → `syncTasks` (тихо).
- `CloseStartDueTaskEr` — `closeTasks` по виду и ключу `streamId` (образец `close-outcome-due-task.er.ts`); `SyncStartDueTaskEr` — читает поток, по `isStartDue` открывает тихо или закрывает.
- Query получателей. Регистрация в `stream.module.ts`.

### UI

- **Уведомление `streamLaunched`** (`platform/ui/src/streams/manage-stream/`; образец — `enrollment-approved.notification.ts` и его вид). `event: StreamEvents.launched`, получатели — query выше, `reads: [GetStreamUcDef]`, `links: () => [{ screen: StudyHubScreenDef, label: '🎓 Начать учёбу' }]`. Текст (вид в `frontend/streams/chat`):

  ```
  🚀 Поток «{streamTitle}» начался — первый шаг уже ждёт тебя.

  🎓 Начать учёбу — первый шаг и программа модуля.
  ```

  Строку кнопки собрать через `EnrolledButtonsText` (без группы) или прямо — без повтора подписи (подпись — из `linkLabel`). Название потока не прочиталось — реши по образцу `enrollmentApproved` (без названия: `🚀 Поток начался — первый шаг уже ждёт тебя.`) и запиши.
  Примеры: обычный, «Длинное название», «Спецсимволы MarkdownV2» (как у `streamCompleted`).
- **Плаг `startDueTask`** (место «вид дела» `TaskKindSocketDef`, ключ `STREAM_TASK_KINDS.startDue`; где лежит — рядом с карточкой потока, `platform/ui/src/streams/…`, и код в `frontend/streams/logic`). Образцы: `outcome-due-task.plug.ts` (+ `.pcode.ts`) и `enrollment-request-task.plug.ts` (вариант `uc` + `confirm`). Читает `getStream` (название, старт, статус), число записанных (`getStreamMembers` или поле `studentsCount` — как на карточке). Дела нет, если поток не в наборе или день старта не наступил (`isStartDue` — как вычисляется на экране без пересчёта: признак из `getStream`, например `startDue: boolean` в выводе — добавь и запиши). Тексты (SC-1):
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
11. Снимки бота: уведомление (3 примера), карточка дела (3), «Новое дело», хаб в наборе, подтверждение (если оно в снимках). Разница до `-u` — показать в отчёте; сверх SC — стоп.
12. e2e (`runners/bot/tests/e2e/streams-topic.e2e.test.ts` или рядом), если там есть запуск: после запуска студент получает сообщение — по образцу соседних e2e, без новой обвязки.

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
