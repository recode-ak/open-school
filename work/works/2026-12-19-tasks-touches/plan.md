# Касания: напоминания и сроки — план

*Шляпы: tech-lead (домен, прикладной, UI), product, test-designer, data-keeper (формат записи дела). architect — не по триггеру: нового модуля, хранилища и ребра модулей нет (потоки и отзывы уже зависят от задач). security-auditor — не по триггеру: новых вызывающих и чужих чтений нет.*

## 0. Саммари

Две фазы. **Ф1 — ядро касаний и сводка:** у записи дела два необязательных поля (`expiresAt`, `remindedAt`), правило «пора напомнить» в `TaskAr`, задание `remindTasks` в 09:00 по школе, события `remindersDue` и `reminded`, сводка `tasksReminder` в UI `tasks`, срок окна отзывов в деле и счёт меню без истёкших (D-DEBT-55, п. 2), уход отдельного напоминания организаторам. После Ф1 исполнитель получает сводку — SC-1, SC-2, SC-3, SC-6. **Ф2 — ждущий и потоки:** весть ждущему (реакция потоков на `reminded`), строки «Моей учёбы» с датой, возврат прошедшего программу (D-DEBT-55, п. 1), обход простоя в 09:00, «учёба ещё не начата» на 2-й день, сообщение о закрытии окна (по В4), скрипт счёта первого запуска, знание (концепция `task.md`, долг, решения) — SC-4, SC-5, SC-7…SC-10.

Ответы человека В4–В6 (spec § 5) — A по таймауту: В5 (слова) — в Ф1; В4 (сообщение о закрытии окна: `task.task.expired` → реакция и уведомление у отзывов) и В6 (весть с каждым напоминанием) — Ф2.

## 1. Расхождения

Модель spec сверена с кодом (`reviews/facts.md`, `reviews/check-spec.md`) и графом. Возвратов в spec нет. Ответы на П-1…П-7:

- **П-1. Какие виды в сводке.** Модуль задач о видах не знает (D-OS-19). Выбрано: зависимость модуля `TaskDeps.selfTouchedKinds: readonly string[]` — виды «со своей цепочкой касаний»; список собирает корень сборки (`runners/assembly/src/open-school-app.ts`) из констант владельцев (`STREAM_TASK_KINDS.studyStalled`, `.studentIdle`, `QUESTIONNAIRE_TASK_KINDS.complete`), владельцы экспортируют их в `contract.ts` константой «свои касания» рядом с видами. По умолчанию вид в сводке: новый вид владельца получает напоминания, пока владелец не скажет иное. Отвергнуто: флаг во входе `openTasks` с хранением в деле — третье поле записи; список видов в модуле задач — знание чужих видов.
- **П-2. Час обхода.** Порог «не начинал» — первый обход после целых суток от запуска (счёт цепочки — сутки вниз); N в тексте — вверх. `INACTIVITY_SWEEP_AT` — одна константа: и расписание, и прогноз дат цепочки (`student-idle-chain.ts` `nextSweepAt`). Перенос 19:00 → 04:00 UTC меняет моменты, но не дни школы в текстах (обход в 09:00 того же дня школы). Тесты миров с моментами обхода переписываются как следствие — в Ф2 до кода смотрится разница снимков (тексты и даты не должны сдвинуться).
- **П-3.** Весть ждущему — уведомление по событию владельца `StudentEvents.waitNoticed`; реакция `noticeWaiting` перечитывает запись (заявка/просьба/итог ещё ждут) — иначе ничего.
- **П-4. Сводка.** `NotificationDef` `tasksReminder` в UI `tasks`: `event: TaskEvents.remindersDue`, получатель — `executorId`, место `taskKind` на `data.cases` — список показов (`dmg-ui` `docs/guides/service-module.md:39`, `decisions.md` «Место на уведомлении»); `total` — из payload события («Всего»); строки по давности (`openedAt`), до 10, «и ещё N». «ждёт N дн.» — по `take.since` показа (сервис уже пишет «⏳ Ждёт» по нему на экране). Длина — CH-01 (пример «long» по образцу `newCase`).
- **П-5. Кто закрывает истёкшее.** `remindTasks` закрывает дела с наступившим `expiresAt` исходом `expired` (одно место для всех видов со сроком); `syncReviewTasks` своё закрытие «истекло» оставляет как страховку (повтор закрытия — без изменений, Р-3). Снять его — не в этой работе.
- **П-6. Строки хаба.** Хаб читает `listOwnStudents` и `getStudentProgress` (`study-hub.screen.ts:161`); `awaitsOutcomeSince` в выводе `getStudentProgress` есть; момент заявки (`enrolledAt` записи-заявки) и просьбы (`returnRequest.at`) — сверить в выводе `listOwnStudents` первым шагом брифа Ф2; нет — добавить поле вывода (как есть в записи).
- **П-7. Порог отзыва.** «До закрытия ≤ 2 дн.» — тем же счётом, что `daysLeft` (`ReviewCampaignAr`: `ceil((expiresAt − at) / сутки)`): правило в `TaskAr` получает тот же счёт от `expiresAt` — в строке всегда «2 дн.» или «1 дн.».

## 2. Что уже есть

- `openTasks`/`syncTasks`/`closeTasks`, `TaskOpeningDcs`/`TaskSyncDcs` — вход дел; `refresh` (обновляет `refs`, момент не двигает).
- «📋 Новое дело» (`newCase`) — образец уведомления с местом `taskKind` и событием модуля задач.
- `JobFromDef` прогон с `job.forEach` и UoW на шаг (`notice-lingering-requests.job.ts`) — образец задания.
- `noticeStreamStarts` — образец задания в 09:00 (`START_DUE_AT`, D-90).
- `ReviewCampaignAr.expiresAt`, `daysLeft`, `isExpired`; `syncReviewTasks` — закрытие «истекло».
- `getStudentProgress.awaitsOutcomeSince`; цепочка простоя `student-idle-chain.ts` (`activeSince`, `lastStudyAt`).

## 3. Устройство

**Домен `task`.**
- `TaskState`: `expiresAt?: Timestamp`, `remindedAt?: Timestamp` (оба `v.optional`; лежащие записи разбираются без миграции).
- `OpenTask`, вход `openTasks` и `syncTasks.items[]`: `expiresAt?`. `TaskOpeningDcs`/`TaskSyncDcs`: новая задача — с `expiresAt`; `refresh` обновляет `refs` и `expiresAt` (те же — `unchanged`).
- `TaskAr`: `isExpired(at)`; `expire(at)` — `close('expired')`; `reminderDue(at): 'none' | 'deadline' | 'regular'` — без срока: `(remindedAt ?? createdAt) + (remindedAt ? 7 : 3) сут ≤ at`; со сроком: не напоминали и `0 < daysLeft(at) ≤ 2`; `remind(at)` — `remindedAt := at`; `view()` — `openedAt` как есть, `expiresAt?`.
- `TaskReminders` (DCS, новый): вход — все задачи исполнителя (открытые и закрытые), `selfTouchedKinds`, `at`; выход — что напомнить сейчас: пауза 3 сут по последнему `remindedAt` всех задач исполнителя; дела со сроком — и в паузу; `first` по делу — «ни одной задаче этого вида и ключа ещё не напоминали» (вход — задачи всех исполнителей этого дела; DCS получает их от задания).
- `TaskEvents`: `remindersDue { executorId, tasks: [{ taskId, kind, key, refs, openedAt }], total }`, `reminded { kind, key, refs, executorId, first }`. В Ф2 по В4 — `expired { kind, key, refs, executorId }`.
- `RemindTasksJobDef`: `dailyAt` 04:00 UTC (`REMIND_AT` в `task`, комментарий «09:00 по школе», D-90), `scans: [TaskArDef]`, `emits: [remindersDue, reminded]`.
- `ListMyTasksUc` — без задач с наступившим `expiresAt` (и в `total`).

**Прикладной `task`.** `RemindTasksJob`: один `now()`; закрыть истёкшие; задачи по исполнителям; на исполнителя — UoW: `remind` задачам, события. Сбой записи — `failed` в отчёте, следующий прогон повторит без двойной сводки (отметка и событие в одной UoW). Репозиторий: выборка «открытые с `expiresAt ≤ at`», «все задачи исполнителей с открытыми делами» — по нуждам, без новой схемы.

**`peer-review`.** `ReviewCampaignTasks` (конверты) — `expiresAt` окна в `openReviewTasks` и `syncReviewTasks`.

**`stream`.** Ф1 — только описание `joinRequestLingered`/`noticeLingeringRequests`; уведомление `groupJoinRequestLingeringReminder` (UI `streams`, код и вид `frontend/streams`) удаляется; `listSchoolOrganizers` — если других потребителей нет (`who-calls`), остаётся (чтение, не мешает) — решение в брифе. Ф2 — `noticeWaiting` (ER на `TaskEvents.reminded`), `StudentEvents.waitNoticed { userId, streamId, what: 'enrollment' | 'return' | 'outcome', days?, repeat? }`; `openOutcomeDueTask` `on: [programFinished, reinstated]` (на `reinstated` — тихо и только если запись ждёт итога); `INACTIVITY_SWEEP_AT` 04:00 UTC; правило «записан до запуска, не начинал» в цепочке (`WARN_AFTER_DAYS_NOT_STARTED = 2`) и признак для текста.

**UI.** Ф1 — `tasksReminder` (UI `tasks`, `frontend/tasks`); вид строки «ждёт N дн.». Ф2 — весть ждущему ×3 (UI `learning`), строки хаба (`frontend/learning`), заголовок и notice `studyStalledTask` для не начавшего (`platform/ui/src/learning/resume-study/`), по В5 — `notice` отзывов, по В4 — уведомление о закрытии (UI `tasks`).

**Сборка.** `runners/assembly` — `selfTouchedKinds` из контрактов владельцев.

## 4. Фазы

### Ф1. Ядро касаний и сводка

- **Цель:** исполнитель получает утреннюю сводку висящих дел; окно отзывов напоминает за 2 дня и уходит из счёта сразу.
- **Истории:** Алексей US-1, US-2, US-5, US-6; Ержан US-1, US-3, US-5, US-6, US-7; Бахыт US-1, US-4; Тимур US-4; Айдар US-2, US-3.
- **Элементы:** `TaskState`, `TaskAr`, `TaskReminders`, `TaskEvents`, `RemindTasksJobDef`/`RemindTasksJob`, `openTasks`/`syncTasks` (вход), `listMyTasks`, `TaskDeps.selfTouchedKinds`, сборка; `peer-review` конверты; `tasksReminder`; удаление `groupJoinRequestLingeringReminder`.
- **Режим:** новое поведение; ритм — пачкой по слоям (домен → прикладной → UI), тест раньше кода в каждом слое.
- **Критерии фазы (из К-1…К-9, К-15):**
  - домен: тесты `TaskAr.reminderDue` (3 сут / 7 сут / срок ≤ 2 дн. / закрытое — `none`), `TaskReminders` (пауза 3 сут по всем задачам, и закрытым; срок — в паузу; исключённые виды; `first` по виду и ключу при смене исполнителя) — красный: нет методов и DCS;
  - прикладной: `RemindTasksJob` — сводка одна на исполнителя, `remindedAt` у всех её дел, истёкшие закрыты `expired` без событий, повтор прогона в тот же день пуст; `listMyTasks` — истёкшее не в списке и не в `total` (критерий D-DEBT-55 п. 2); `openReviewTasks`/`syncReviewTasks` кладут `expiresAt` — красный: нет поля и задания;
  - UI: снимки `tasksReminder` — 3 дела (SC-1), 1 дело (SC-2), 12 дел («и ещё 2»), строка без `since`, длинная (CH-01), спецсимволы — ровно образцы SC-1/SC-2/SC-3 с учётом ответа В5; уведомления `groupJoinRequestLingeringReminder` в наборе нет (`rg groupJoinRequestLingeringReminder` — пусто в коде и видах);
  - `CI=true bun run check` — pass; разница снимков сверх образцов — стоп и менеджеру.
- **Зависимости:** нет. UI-шаг ждёт В5 (стоп комнаты перед снимками, если ответа нет).
- **Комната:** test-designer → developer, Opus (новое поведение); ревью — отдельной комнатой, Opus.

### Ф2. Ждущий и потоки

- **Цель:** ждущий знает, что о нём помнят; «Моя учёба» показывает, с какого дня ждёт; утро вместо полуночи; не начавший узнаёт на 2-й день.
- **Истории:** Тимур US-1, US-2, US-3, US-5; Айдар US-1, US-5, US-6; Айгерим US-1, US-3; Бахыт US-2, US-5; Алексей US-3, US-4; Ержан US-2, US-4 (частично).
- **Элементы:** `noticeWaiting`, `StudentEvents.waitNoticed`, весть ×3 (по В5, В6); строки хаба; `openOutcomeDueTask` на `reinstated`; `INACTIVITY_SWEEP_AT`; правило «не начинал» и тексты `studyStalledTask`; по В4 — `TaskEvents.expired` и уведомление; скрипт `scripts/tasks-touches.ts` (только чтение: сколько сводок и вестей уйдёт в первые 09:00 и кому, по видам; образец `scripts/stream-signals.ts`); знание: концепция `platform/domain/docs/task.md` (§ 23, 37, 41), D-DEBT-55 — снять по критерию, описание `joinRequestLingered`, release-check.
- **Режим:** новое поведение; пачкой по слоям.
- **Критерии фазы (К-10…К-16):** весть — одна в утро первого напоминания (или с каждым — по В6), не приходит, если дело решено до прогона; смена ментора не даёт второй «первой» вести; строки хаба — образцы SC-5; `reinstated` открывает дело итога тихо (критерий D-DEBT-55 п. 1); обход 04:00 UTC, тексты и даты цепочки в снимках не сдвинулись; «учёба ещё не начата» — записанному до запуска на 2-й день, принятому в идущий и возвращённому — прежнее на 3-й; скрипт печатает отчёт без записи; `CI=true bun run check` — pass.
- **Зависимости:** Ф1 (`reminded`, `expired`). В4 и В6 — до UI-шага Ф2.
- **Комната:** test-designer → developer, Opus; скрипт — Sonnet по образцу; ревью — Opus.

## 5. Данные, доступ

*data-keeper.* Запись дела (`task/tasks.json`) получает два необязательных поля; лежащие записи разбираются как есть, миграции нет. Первый прогон `remindTasks` пишет `remindedAt` давним делам видов сводки и закрывает истёкшие окна `expired` (сейчас это делает сверка — ничего нового). На 2026-12-19 на проде видов сводки среди открытых нет (координатор): 0 сводок, 0 вестей; перед выкаткой — скрипт Ф2, отчёт — в release-check. **Откат:** прежний код читает запись без новых полей (`v.object` лишнее отбрасывает при разборе), при записи дела поля теряет — вреда нет (`remindedAt` потерян → после повторной выкатки дело напомнится раньше на шаг). Бэкап до выкатки — `bun run backup` по release-check. Записи студентов: Ф2 не меняет формата (весть — событие без отметки в записи; «первая» — по `remindedAt` задач).

Доступ: новых вызывающих нет; `remindTasks` — задание, читает только задачи.

## 6. Вопросы человеку, решено без человека, вердикты

- Человеку — В4–В6 (spec § 5), ушли координатору 2026-12-19.
- **Решено без человека:** виды сводки — по умолчанию все, исключения объявляет владелец (П-1); истёкшее закрывает `remindTasks`, страховка сверки отзывов остаётся (П-5); час — `REMIND_AT` 04:00 UTC рядом с заданием, как `START_DUE_AT`.
- Вердикты — заключительный круг плана, проверка отдельной комнатой (`reviews/check-plan.md`).
