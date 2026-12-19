# Бриф Ф1 «Ядро касаний и сводка»

**Вход:** [spec.md](../spec.md) — SC-1, SC-2, SC-3, SC-6; критерии К-1…К-9, К-15 (домен); модель и трассировка — § 4. [plan.md](../plan.md) — §§ 1, 3, 4 «Ф1», 5. Факты кода — [reviews/facts.md](../reviews/facts.md). Режим — новое поведение. Образцы текста утверждены человеком: формулировки — дословно из spec, сдвиг — стоп. **В5 решён (A, spec § 5):** шапка «📋 Ждут тебя — N дела:» / «📋 Ждёт тебя: …»; `notice` отзывов — «окно закроется через {daysLeft} дн» (`mentor-review-task.plug.ts:63`, `subject-reviews-task.plug.ts:72`; меняет и строку «Нового дела» — снимки `newCase` отзывов сдвигаются ровно на это). В4 (сообщение о закрытии окна) и В6 (весть ждущему) — Ф2; событие `task.task.expired` — Ф2.

**Навыки:** домен и прикладной — `node_modules/dmg-core/docs/guides/index.md` (задание — `docs/guides/job.md`); UI и каналы — `node_modules/dmg-ui/docs/guides/index.md` (место на уведомлении — `docs/guides/service-module.md`); правила проекта — `docs/guides/architecture/rules.md`; команды — `docs/guides/ops/commands.md`. Код — классы с ответственностью и API, типы — в `*.types.ts`. `biome check` и `tsc --noEmit` не глушить. TDD: тест и его запуск (красный, по делу) — раньше кода.

## Контракт

### Домен (`platform/domain/src/task`)

- `TaskState`: `expiresAt: v.optional(F.timestamp('до когда дело ждёт'))`, `remindedAt: v.optional(F.timestamp('когда последний раз напомнили исполнителю'))`. Лежащие записи без полей разбираются как есть.
- `OpenTask`, вход `OpenTasksUcDef` и `SyncTasksUcDef.items[]`: `expiresAt?`. `TaskOpeningDcs`, `TaskSyncDcs`: новая задача — с `expiresAt`; `TaskAr.refresh(refs, expiresAt, at)` — обновляет и `expiresAt`; то же — `unchanged` без записи.
- `TaskAr`:
  - `isExpired(at)` — `expiresAt !== undefined && at >= expiresAt`;
  - `expire(at)` — `close('expired', at)` для открытой истёкшей;
  - `reminderDue(at): 'none' | 'regular' | 'deadline'` — закрытая или истёкшая — `none`; со сроком: `remindedAt` нет и `daysLeft(at)` (счёт `ReviewCampaignAr.daysLeft`: `max(1, ceil((expiresAt − at) / сутки))`) ≤ 2 — `deadline`, иначе `none`; без срока: `(remindedAt ?? createdAt) + (remindedAt ? 7 : 3) сут ≤ at` — `regular`;
  - `remind(at)` — `remindedAt := at`;
  - вопросы: `remindedAt`, `kind`, `isOfKind` (есть). Константы `REMIND_FIRST_AFTER_DAYS = 3`, `REMIND_REPEAT_AFTER_DAYS = 7`, `REMIND_PAUSE_DAYS = 3`, `REMIND_DEADLINE_DAYS = 2` — в `task.types.ts` или рядом с агрегатом.
- `TaskReminders` (DCS, новый, `task-reminders.dcs.ts` + `.types.ts`): вход — задачи одного исполнителя (открытые и закрытые), задачи тех же дел у других исполнителей (для `first`), `selfTouchedKinds`, `at`; выход — `{ remind: TaskAr[]; first: Set<taskId> } | 'skip'`:
  - кандидаты — открытые, вид не в `selfTouchedKinds`, `reminderDue ≠ none`;
  - пауза: последний `remindedAt` любой задачи исполнителя (закрытые тоже) `> at − 3 сут` и среди кандидатов нет `deadline` — `skip`; есть `deadline` — в сводку идут **все** кандидаты;
  - `first` по делу (вид + ключ): ни у одной задачи этого дела (всех исполнителей, закрытых тоже) нет `remindedAt`.
- `TaskEvents`: `remindersDue { executorId, tasks: [{ taskId, kind, key, refs, openedAt }], total }` (`tasks` — по давности `openedAt`, все напоминаемые; `total` — все открытые и не истёкшие дела исполнителя, и свои цепочки); `reminded { kind, key, refs, executorId, first }`. Описания — кто потребитель (сводка UI `tasks`; весть ждущему у владельца — Ф2).
- `RemindTasksJobDef` (`task/job/remind-tasks.job.ts`): `dailyAt` из `REMIND_AT = { hour: 4, minute: 0 }` (комментарий: 09:00 по школе, UTC+5, D-90), `scans: [TaskArDef]`, `emits: [remindersDue, reminded]`.
- `TaskModuleDef` — задание в `jobs`.
- `ListMyTasksUcDef` — описание: истёкшие (`expiresAt` наступил) не отдаются и не считаются.

### Прикладной (`backend/task`, `backend/peer-review`, `runners/assembly`)

- `TaskDeps.selfTouchedKinds: readonly string[]`; в сборке — из констант владельцев: в `platform/domain/src/stream/contract.ts` и `platform/domain/src/questionnaire/contract.ts` экспорт `…_SELF_TOUCHED_TASK_KINDS` (`stream.studyStalled`, `stream.studentIdle`; `questionnaire.complete`) рядом с `…_TASK_KINDS`, JSDoc «Кто/Зачем».
- `RemindTasksJob`: один `now()`; (1) открытые с наступившим `expiresAt` — `expire`, каждая в своей UoW, без событий; (2) исполнители с открытыми делами — `TaskReminders`; не `skip` — одна UoW на исполнителя: `remind` всем, `remindersDue` один раз, `reminded` на каждую. Сбой записи — `failed` в отчёте; повтор прогона не задваивает (отметка и события в одной UoW). Выборки репозитория — по нужде (`findOpenExpired(at)`, задачи исполнителя, задачи по виду и ключу) — без новой схемы хранения.
- `ListMyTasksUc` — фильтр истёкших до сортировки и среза (`total` — без них).
- `peer-review`: конверты `ReviewCampaignTasks` — `expiresAt` окна в `openReviewTasks` и `syncReviewTasks`; своё закрытие «истекло» в `syncReviewTasks` остаётся (П-5).

### UI (`platform/ui/src/tasks`, `frontend/tasks`; `platform/ui/src/streams`, `frontend/streams`)

- `TasksReminderNotificationDef` (`view-my-tasks/tasks-reminder.notification.ts`): `event: TaskEvents.remindersDue`, получатель `executorId`, `sockets: [{ socket: TaskKindSocketDef, at: 'cases' }]` — список показов; `data`: `cases[]` (показы по порядку `tasks`), `total`. Вклада или дела нет (решено/не отдаёт) — строки нет; не осталось ни одной — сообщения нет (уведомление пустым не уходит: проверь, как `dmg-ui` даёт «не слать», иначе — строка «📋 …» без строк недопустима → стоп и менеджеру).
- Вид: SC-1 (несколько), SC-2 (одно — «📋 Мои задачи» — подпись одна на уведомление, решение координатора), > 10 — первые 10 и `и ещё N — в «Моих задачах»`. Строка — `notice` вклада, без него `title`; хвост ` — ждёт N дн.` по `take.since` (N — сутки вниз, как «⏳ Ждёт» экрана), нет `since` — без хвоста. Слова шапки и строки отзыва — по В5-A (выше).
- Примеры уведомления: 3 дела, 1 дело, 12 дел, без `since`, длинная строка (CH-01, как `newCase` `long`), спецсимволы MarkdownV2.
- `groupJoinRequestLingeringReminder` — удалить Def, код, вид, тесты, снимки, регистрацию; `GroupJoinRequestLingered` (подавшему) — не трогать. `listSchoolOrganizers` — `bunx dmg-core who-calls listSchoolOrganizers`: других нет — оставить (не мешает), запиши в сдачу.

## Случаи для тестов (test-designer)

- `reminderDue`: открыто 2 сут 23 ч — `none`; 3 сут — `regular`; напоминали 6 сут назад — `none`, 7 — `regular`; закрытое — `none`; со сроком 3 дн. до конца — `none`, 2 — `deadline`, 1 — `deadline`; со сроком, уже напоминали — `none`; истёкшее — `none`; давнее (сверка, `createdAt` 128 сут назад) без `remindedAt` — `regular` (В3-A).
- `TaskReminders`: два дела `regular` — одна сводка с обоими; напоминали 2 сут назад по закрытому делу — `skip`; то же, но одно дело `deadline` — в сводку все кандидаты; вид из `selfTouchedKinds` — не кандидат; смена исполнителя (старая задача `cancelled` с `remindedAt`, новая без) — `first` нет; два организатора на одной заявке — каждому своя сводка, `first` у дела — один раз на прогон (не дважды).
- `RemindTasksJob`: сводка одна на исполнителя; `remindedAt` записан; истёкшее окно закрыто `expired` без событий; второй прогон того же дня — пусто; исполнитель без кандидатов — ничего.
- `listMyTasks`: окно истекло час назад, сверки не было — дела нет, `total` меньше (критерий D-DEBT-55 п. 2).
- `openTasks`/`syncTasks`: `expiresAt` сохранён; сверка с новым `expiresAt` — обновлён.
- UI: снимки шести примеров; пустой список показов.

## Риски

- **Перезапуск около 04:00 UTC** — прогон `dailyAt` пропущен, сводка — назавтра. Не чиним, строка в сдачу.
- **Живые данные.** Первый прогон пишет `remindedAt` давним делам и `expired` истёкшим (plan § 5). На 2026-12-19 видов сводки среди открытых нет; счёт перед выкаткой — скрипт Ф2.
- **Откат** — прежний код поля отбрасывает при разборе (проверь `v.object` в схеме дела — не `strictObject`) — запиши, где видно.

## Границы и документы

- Не трогать: потоки, кроме удаления уведомления организаторам и констант «свои касания»; весть ждущему, хаб, час обхода — Ф2.
- Правила — по ID из `docs/guides/architecture/rules.md`; красная проверка — `bunx dmg-core docs show <ID>`.
- `bun run docs:gen` после кода; разница `docs/state/` — в коммит.
- Мутации — `bunx dmg-core mutate --report` по изменённому коду каждого слоя: строки — в `mutations.md` работы; выживший по делу — тест.

## Правки по проверке плана (`reviews/check-plan.md`, 2026-12-19) — сильнее текста выше

- **`first` — по эпизоду дела:** открытые задачи вида и ключа и закрытые с `closedAt ≥ min(createdAt)` открытых; ни у одной нет `remindedAt` — `first`. Повторная просьба после отказа — `first`; смена ментора — нет.
- **`REMIND_SLACK = 1 ч`:** «пора» — прошло ≥ N сут − запас; пауза — < 3 сут − запас (время прогона плавает).
- **`remindersDue` выпускает агрегат-носитель** (одна из задач сводки): UoW публикует только события агрегатов.
- **Фильтр истёкших — в `MyTasksDqs`.**
- **Закрытие по сроку — только `remindTasks`** (В4-A требует события в Ф2): `TaskSyncDcs` не закрывает открытую задачу с наступившим `expiresAt`; в `syncReviewTasks` шаг «истекло» убрать (П-5 плана переигран). Задачи без `expiresAt` (до выкатки) сверка закрывает как раньше.
- **Пустой список показов** — `err` из `load` (отказ с `warn`, `ui-notifier.ts:363,450-465`); заявки нет (редкая гонка). Форма и «и ещё N» — по показанным строкам; пример CH-01 — 10 длинных строк.
- **Риск рестарта снят:** `JobRunJsonRepo` догоняет пропущенный прогон — проверить и записать.
- **Случаи сверх списка:** повторная просьба → `first`; `first` у двух исполнителей в задании; сдвиг времени прогона ± секунды; срок «2 сут 1 ч» (`daysLeft` 3 → `none`); сбой записи посреди UoW → `failed`, повтор без двойной сводки; `refresh` тем же → `unchanged`; «▶️ К задаче» на истёкшее дело; форма при выпавших строках; явное время в фикстурах SC-1; разбор старой записи без новых полей.

## Документы

- Описания «организаторам … напоминание» — поиск `rg -n "организатор.*напомин|напомин.*организатор" --glob '!work/**' --glob '!CHANGELOG.md'`: `platform/domain/src/stream/group-participant/job/notice-lingering-requests.job.ts:14`, `platform/domain/src/stream/group-participant/group-participant.events.ts:28`, `platform/domain/docs/school.md:82`, `frontend/streams/logic/src/student-group/group-applicant.ts:14` — поправить в Ф1.
- Комментарий `TaskState` «отдельного поля нет» (`task.state.ts:57-59`) — под новые поля.
- C-DEBT-92 (`docs/roadmap/debt/code.md:100`) — место уходит вместе с уведомлением: запись долга удалить, если признак больше нигде не находится.
- Концепция `platform/domain/docs/task.md` — Ф2.

## Не покрыто платформой

- «Не слать» уведомление при пустом месте — только отказом с `warn`; заявки нет (D-DEBT-58: не на каждый случай), строка в итог.

## Что сдать

- `CI=true bun run check` — pass; время и число тестов (база — 7478, 30 с).
- Убыль тестов — списком «что защищал → где покрыто».
- Отклонения от брифа — списком с причиной.
- Снимки: разница просмотрена до `-u`, сверена с `CI=true`; сдвиг сверх SC-1, SC-2, SC-3, SC-6 — нет.
- Коммиты в ветку `tasks-touches` слоями или одним; сообщения на русском, со строкой `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push нет.
- Сдачу пиши **в этот бриф** разделом `## Сдача` с пунктами «Сделано», «Отступления», «Пробелы»; ответ менеджеру — дополнительно, не вместо. Отметки в `tasks.md` и журнал — не трогать (их ведёт менеджер).

## Стоп и вопрос менеджеру

- Текст сверх образцов spec или до ответа В5; сдвиг снимков сверх SC.
- Третье поле записи дела, миграция, новое поле в записях других модулей.
- Новое ребро модулей (кроме существующих зависимостей от `task`).
- Нехватка `dmg-core`/`dmg-ui` (например, «не слать уведомление» при пустом списке) — черновик заявки в `work/works/2026-12-19-tasks-touches/requests/`, стоп.
- `node_modules` не править; деструктивный git — нет; `data/` — не трогать (seed — только `DB_DIR=./data/fixtures`).

## Сдача

Коммиты: `6759002ba` (домен и прикладной), `d3a070ef2` (слова В5, снято напоминание организаторам), `9c5b4004c` (снят экран заявки в группу), `0a08399f6` (сводка `tasksReminder`), `f7d31456a` (сдача и тесты границ), последний — правки ревью V1–V6, V10 (`reviews/f1-review.md`). `CI=true bun run check` — pass, 7535 тестов (база 7478), 26 с. Мутации — [mutations.md](../mutations.md): домен и прикладной 70 → выжившие 3 (границы) закрыты тестами, 0; UI сводки 52 → 6 выживших, все эквивалентные (склонение).

### Сделано

- **Домен `task`:** поля `expiresAt`, `remindedAt`; `TaskAr.reminderDue/remind/expire/isExpired/refresh(…expiresAt)`, `announceReminders`; события `remindersDue`, `reminded`; DCS `TaskReminders` (кандидаты, пауза 3 сут с запасом 1 ч, `deadline` пробивает паузу, `first` по эпизоду дела); `MyTasksDqs` прячет истёкшие; `TaskSyncDcs` истёкшие не трогает; задание `RemindTasksJobDef` (`dailyAt` 04:00 UTC = 09:00 школы).
- **Прикладной:** `RemindTasksJob` (истёкшие — `expired` без событий, своя UoW; сводка — одна UoW на исполнителя), выборки `findOpen`, `findOpenExpired`, `findByExecutor`, `findByKey` (память и JSON, `RepoContract`); `TaskDeps.selfTouchedKinds` из констант владельцев (`STREAM_SELF_TOUCHED_TASK_KINDS`, `QUESTIONNAIRE_SELF_TOUCHED_TASK_KINDS`); `syncReviewTasks` — только сверка живых окон с `expiresAt`, своё «истекло» убрано.
- **UI:** уведомление `tasksReminder` (Def, код, вид, 6 примеров, снимки; SC-1 и SC-2 — снимки на настоящем `UiNotifier` с явным временем, `open-school-bot-task-cards.test.ts`); общий `WaitingDays` для «⏳ Ждёт» и «ждёт N дн.»; `notice` отзывов по В5-A; снято `groupJoinRequestLingeringReminder`, экран `groupRequest` и сторис `decideGroupJoin` (по решению координатора); C-DEBT-92 снят; документы — `platform/ui/docs/tasks.md` § 7, `streams.md`, `platform/domain/docs/peer-review.md`, `school.md`.

### Отступления

- `TaskReminders.apply(at)` сам ставит отметки и выпускает события, возвращает напомненные задачи (а не `{ remind, first } | 'skip'`): `first` считается до отметок прогона — так два организатора на одной заявке не получают `first` дважды.
- `ReviewCampaignEvents.created` несёт `expiresAt` — нужно `openReviewTasks` для срока задачи.
- `RemindTasksJobDef` экспортирован из контракта `task` (сборке и e2e: `runJob`).
- e2e `outcome-reviews` Е-5/Е-8 переведены на `remindTasks`: закрывает по сроку теперь оно; Е-5 приведён к К-7 (до прогона дела нет в списке, запись ещё открыта).
- Тесты `expiresAt` во входах `openTasks`/`syncTasks` и в конвертах отзывов писались вместе с полем, без отдельного красного запуска; проверены ручной мутацией (без поля во входе UC тест падает).
- Удалён `GroupApplicant` (`frontend/streams/logic/src/student-group/group-applicant.ts`) — единственный потребитель ушёл с напоминанием.
- Сняты экран `groupRequest` и сторис `decideGroupJoin` (решение координатора по UI-07); e2e решения заявки — через карточку дела в «Моих задачах».
- «ждёт 0 дн.» не пишется: дело ждёт с сегодня — без хвоста (решено без человека).
- В снимке SC-1 строка отзыва первая: строки по давности задач, окно отзывов открыто 14 дек. — раньше заявки (15) и итога (16); в образце spec она третья. Тексты строк — дословно образец.
- **Носитель сводки — первая (давняя) задача**, а не последняя (ревью V1): порядок записи UoW даёт «нет носителя — нет отметок».
- **DOM-04 (ревью V2):** геттеры `TaskAr.kind`, `openedAt`, `remindedAt` сняты; вместо них вопросы `isReminded()`, `isRemindedAfter(t)`, `isSameCase(other)`, `isClosedSinceOpened(other)` (заменил `isClosedSince(at)`); вид — `isOfKind`; ключ дела в задании — из `view()`. Тесты состояния читают `snapshot()`.
- **Окно отзывов, закрытое возвратом**, закрывается теперь исходом `cancelled` (реакция `CloseReviewTasksEr` на «ушёл» и сверка: ключа нет среди живых окон), а не `expired` из `syncReviewTasks` — шаг «истекло» снят по брифу.
- **Снимки SC-3 и SC-6** на настоящих вкладах — сверх брифа (ревью V10): организатору строка заявки в группу, студенту строка отзыва ментору; тексты — дословно образцы spec (SC-3 — одной строкой, дело у организатора одно).
- Пустая сводка — отказ `TASKS_REMINDER_EMPTY` (`frontend/tasks/logic/src/view-my-tasks/tasks-reminder.errors.ts`): прецедент — `StreamTopicFinishedNotificationCode`; в логе `warn` «отказ уведомления» с кодом.

### Правка по приёмке

Решение координатора: в сводке `tasksReminder` строки «Всего в «Моих задачах»: N.» и «и ещё N — в «Моих задачах»» заменены одной последней строкой «Ещё N — в «Моих задачах».»: N — `total` без показанных строк (до 10), показано всё — строки нет; одно дело — та же строка при `total` больше 1. Шапка «📋 Ждут тебя — N дела:» считает показанные строки (больше 10 дел — «10 дел»); склонение сужено до «дела/дел» (в шапке 2–10). Красный запуск `bun test frontend/tasks/chat/src/view-my-tasks/tasks-reminder.view.test.ts` до кода: `7 pass / 4 fail` — `(fail) tasksReminder — одно дело > В-5. других открытых дел больше — «Ещё N — в «Моих задачах».»…`, `(fail) … В-2. шапка с числом строк, строки, «Ещё N» — total без показанных`, `(fail) … В-5. показаны все открытые дела — строки «Ещё» нет`, `(fail) … В-4. больше 10 → первые 10, шапка по показанным…`. Снимки под `CI=true` до правки — 7 fail, разница только в этой строке: SC-1 («Всего…: 5.» → «Ещё 2…»), SC-2 (+«Ещё 4…»), примеры `several`, `noSince` (+«Ещё 1…»), `long` («Ещё 989…»), `many` (шапка 12 → 10 дел, «и ещё 2» и «Всего…: 14.» → «Ещё 4…»), `markdown` (показаны все — «Всего…: 2.» снята); SC-3 и SC-6 (`total` 1) не сдвинулись. Порядок записей `.snap` после `-u` восстановлен правкой. Описания Def и `platform/ui/docs/tasks.md` § 7 — по новой строке.

### Красный запуск новых тестов (ревью V5)

Запуск до кода, по слоям; строки — из вывода `bun test`:

- **Домен** (`cd platform/domain && bun test src/task`, до `TaskAr`-правок и DCS): `46 pass / 28 fail` — `TaskAr.reminderDue` 13, `TaskAr.isExpired` 4, `TaskAr.expire` 4, `TaskAr.remind` 2, срок в `create`/`refresh`/`TaskOpeningDcs`/`TaskSyncDcs` по 1; `TaskReminders` — `error: Cannot find module './task-reminders.dcs'`. Пример: `(fail) TaskAr.reminderDue > …`, `(fail) TaskSyncDcs > срок дела: недостающему исполнителю — новая задача со сроком…`.
- **Домен, правки проверки плана** (носитель, `first` по эпизоду, запас, сверка истёкших): `80 pass / 9 fail` — `(fail) TaskSyncDcs > срок задачи наступил, дела нет среди ждущих — сверка её не закрывает…`, `(fail) TaskReminders > два дела «пора» — … сводку несёт последняя`, `TaskReminders — первое напоминание по эпизоду дела` 1, `reminderDue` 2, `remind` 2, `announceReminders` 1.
- **Прикладной** (`cd backend/task && bun test`): `31 pass / 14 fail` — `TaskJsonRepo` (выборки, `RepoContract`) 8, `RemindTasksJob` 4, `ListMyTasksUc — срок дела` 1 (фильтр истёкших), `createTaskModule — runJob > сводка через 3 дня: отметка напоминания на диске` 1. `MyTasksDqs` с `at` — тест правлен вместе с кодом, красный запуск поведения — строкой `ListMyTasksUc — срок дела`.
- **Сборка:** `(fail) OpenSchoolApp: утренняя сводка — … > К-8: напомнено только дело без своей цепочки`, `0 pass / 1 fail`.
- **peer-review:** `122 pass / 2 fail` и `89 pass / 3 fail` — `(fail) OpenReviewTasksEr > created → openTasks … срок — конец окна`, `SyncReviewTasksJob — живые окна` 1, `ReviewCampaignAr.create` 1, `ReviewCampaignTasks` 2.
- **UI** (`bun test …/tasks-reminder.ncode.test.ts …/tasks-reminder.view.test.ts`): `1 pass / 17 fail` — `error: TODO: реализовать загрузку` (код-заглушка генератора), `(fail) tasksReminder — одно дело > В-1. …`; зелёный до кода — только «ровно 10 → без «и ещё»» (проверка отсутствия). Снимки — `CI=true`: `Snapshot creation is disabled in CI environments` на шести примерах и SC-1/SC-2, затем SC-3/SC-6.
- **Правки ревью:** домен `91 pass / 5 fail` — `(fail) TaskAr — вопросы сводки > isReminded…` (4 вопроса) и `(fail) TaskReminders > … сводку несёт первая (давняя)`; прикладной `6 pass / 1 fail` — `(fail) RemindTasksJob > сбой записи задачи после носителя…`.
- Без красного: тесты `expiresAt` во входах UC (см. «Отступления»), тесты границ по мутациям (`f7d31456a` — граница уже верна, проверены выживанием мутанта до теста и его гибелью после).

### Пробелы

- **Заявка `dmg-ui` не подана:** ни подпись ссылки по данным (черновик `requests/dmg-ui-link-label-by-data.md`), ни «не слать» без отказа — по D-DEBT-58 (не на каждый случай), решение координатора.
- **Ночной догон:** `JobRunJsonRepo` догоняет пропущенный прогон один раз через ~3 мин после старта (`node_modules/dmg-core/src/app/job/scheduled-job-runner.ts:98-119`, store — `runners/assembly/src/open-school-app.ts:212-219`): рестарт ночью после пропуска 04:00 UTC пришлёт сводку ночью. При первом деплое истории нет — догона нет, первая сводка в ближайшие 09:00.
- **Сбой записи посреди сводки (правка ревью V1).** Носитель — первая (давняя) задача сводки, регистрируется и пишется первым. `UnitOfWork.commit` (`node_modules/dmg-core/src/app/uow/unit-of-work.ts:126-170`) пишет по порядку регистрации, на сбое останавливается и публикует события только уже записанных. Отсюда: сбой носителя — `failed`, у исполнителя ни `remindedAt`, ни `reminded`, ни сводки; завтрашний прогон повторит сводку целиком (паузы нет — отметок нет). Сбой задачи после носителя — сводка ушла со всеми строками, `remindedAt` и `reminded` — у записанных; у незаписанной отметки нет, она «пора» и после паузы снова войдёт в сводку — повтор строки, не потеря. Тесты — `backend/task/src/task/job/remind-tasks.job.test.ts`, два случая «сбой записи носителя…» и «сбой записи задачи после носителя…». Прежнее описание («повтор без двойной») было неверно: при носителе последним сбой оставлял отметки и `reminded` остальных, а сводки не было — потеря на 3–7 сут.
- **Кнопка старого напоминания организатору** («Открыть заявку» на снятый экран): человек видит «Прежний экран не восстановлен — начнём сначала.», затем главное меню «Привет, …!» с «📋 Мои задачи (N)» — путь, не тупик. Где видно: `runners/bot/tests/e2e/streams-group.e2e.test.ts`, тест «лежащая кнопка прежнего напоминания организатору».
- **Откат:** схема дела — `v.object` (`platform/domain/src/task/task/task.state.ts:58`), прежний код новые поля молча отбрасывает при разборе (и теряет при записи).
- `listSchoolOrganizers` оставлен: потребители `alumniReviewDue`, `studentGroupSetup`.
- `docs/roadmap/tasks-system.md` п. 1 и концепция `platform/domain/docs/task.md` — Ф2.
- **Убыль тестов** (что защищал → где покрыто):
  - `group-join-request-lingering-reminder.ncode.test.ts` (имя, ник, профиля нет, ссылка) → уведомление снято (К-9); строка заявки в сводке — `group-join-task.pcode` (`notice`) и снимки `tasksReminder`;
  - `group-request.scode.test.ts` (данные, «Принять», «Отклонить» со словом и без, `REQUEST_NOT_PENDING`, отказ политики, «Профиль») → карточка дела `group-join-task.pcode.test.ts` (решения, слово, профиля нет, отказ чтения) и e2e `streams-group`; закрытый личный чат «✉️» и «Профиль» карточки — сервис «Моих задач» (`my-tasks.scode.test.ts`);
  - `group-request.view.test.ts` (зона на границе суток, «✉️», отказ) → вид снят; «⏳ Ждёт» карточки по зоне — `my-tasks.scode.test.ts`;
  - 9 снимков и 2 точечных теста превью экрана, 5 записей превью напоминания → вместе с видами; e2e: тест зоны времени экрана заявки снят, решение — через карточку;
  - `sync-review-tasks.job.test.ts` «истекло 2 дня назад — closeTasks обоих видов «истекло»» → закрытие по сроку перешло в `remindTasks`: `remind-tasks.job.test.ts` «истёкшее дело закрыто «истекло»…», сверка истёкшую не трогает — `task-sync.dcs.test.ts` «срок задачи наступил…»; живые окна — `sync-review-tasks.job.test.ts` (истёкшее окно — только `syncTasks`, отчёт `{processed: 2}`);
  - там же «истекло 8 дней назад — вызова closeTasks нет» (окно просмотра 7 сут) → окна просмотра больше нет, константа снята; `remindTasks` закрывает любую истёкшую открытую задачу — тот же тест задания;
  - там же «окно, закрытое возвратом … — «истекло»» → исход теперь `cancelled` (см. «Отступления»): `close-review-tasks.er.test.ts` «окно «ушёл» пары есть → оба дела окна отменены» и `task-sync.dcs.test.ts` «ключа задачи нет среди дел — закрыта cancelled».
