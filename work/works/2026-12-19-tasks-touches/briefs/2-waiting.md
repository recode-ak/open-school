# Бриф Ф2 «Ждущий и потоки»

**Вход (после Ф1 — её «Сдача» в [briefs/1-core.md](./1-core.md)):** [spec.md](../spec.md) — SC-4, SC-5, SC-6 (шаг 3, В4-A), SC-7, SC-8, SC-9, SC-10; критерии К-7 (сообщение), К-10…К-16; модель и трассировка — § 4; решения человека В4–В6 — § 5. [plan.md](../plan.md) — §§ 1, 3, 4 «Ф2», 5 (совместимость). Ф1 — [briefs/1-core.md](./1-core.md), её «Сдача» (что уже есть: поля дела, `TaskReminders`, `remindTasks`, `remindersDue`, `reminded`, `expire`). Режим — новое поведение. Образцы текста утверждены человеком: формулировки — дословно из spec, сдвиг — стоп.

**Навыки:** как Ф1 (`node_modules/dmg-core/docs/guides/index.md`, `node_modules/dmg-ui/docs/guides/index.md`, `docs/guides/architecture/rules.md`, `docs/guides/ops/commands.md`). TDD: тест и его запуск (красный, по делу) — раньше кода. Снимки — разница до `-u`, сверка с `CI=true`.

## Первый шаг — сверка (до тестов)

- Вывод `listOwnStudents`: есть ли момент заявки (`enrolledAt` записи-заявки) и просьбы (`returnRequest.at`) — П-6; нет — добавить поле вывода (из записи, без нового поля записи).
- Где у отзывов «кто не написал и сколько из скольких» (`GetMyCampaigns`, прогресс окна) — для сообщения В4-A ментору и студенту (П-8 «Написано: N из M»).
- Как `student-idle-chain.ts` считает простой и где встаёт правило «записан до запуска, не начинал» (`activeSince` = момент запуска потока, `lastStudyAt` пусто).

## Контракт

### `task` (домен и прикладной)

- `TaskEvents.expired { kind, key, refs, executorId }` — выпускает `TaskAr.expire` (задание `remindTasks`, Ф1: сейчас истёкшие закрываются в своей UoW без событий — добавить событие туда же); описание — потребитель у владельца (отзывы). Задачи без `expiresAt` (до выкатки) сверка закрывает как раньше — без сообщения.
- `reminded` — без изменений; `first` (эпизод, Ф1) выбирает текст вести.

### `stream`

- `StudentEvents.waitNoticed { userId, streamId, what: 'enrollment' | 'return' | 'outcome', first: boolean, days }` — `days` — сутки вниз от «ждёт с» владельца (`enrolledAt`, `returnRequest.at`, `programDoneAt`).
- ER `noticeWaiting` (`on: [TaskEvents.reminded]`): виды `stream.enrollmentRequest`, `stream.returnRequest`, `stream.outcomeDue`; перечитывает запись — всё ещё ждёт (заявка `requested`; просьба ждёт; итог не поставлен) → `waitNoticed`; нет — ничего. Решение «пора и что сказать» — в `StudentAr` (метод вопроса), не в ER.
- `openOutcomeDueTask`: `on: [programFinished, reinstated]`; на `reinstated` — только если запись ждёт итога, тихо (`quiet`). Критерий D-DEBT-55 п. 1.
- `INACTIVITY_SWEEP_AT = { hour: 4, minute: 0 }` (09:00 школы); описание задания и JSDoc.
- Правило «записан до запуска, не начинал»: на первом обходе, когда от запуска прошли целые сутки (счёт цепочки — сутки вниз), — `inactivityWarning` (дело «Учёба стоит»), с признаком «не начинал» для текста; принятый в идущий поток и возвращённый — прежнее правило на 3-й день. Константа дня — рядом с `WARN_AFTER_DAYS`.
- Описание `joinRequestLingered`, `noticeLingeringRequests` — если не сделано в Ф1.

### `peer-review`

- ER на `TaskEvents.expired` (виды `peer-review.mentorReview`, `.subjectReviews`): окно и что не написано → событие владельца (например, `ReviewCampaignEvents.windowMissed { userId, streamId, closedOn, missing: { mentee?: name } | { written, total } }`) → уведомление; написал всё — ничего.

### UI

- Весть ждущему (UI `learning`): одно уведомление на `waitNoticed`, тексты SC-4 — `first` / повтор, по `what`; без кнопок.
- Строки хаба «Моей учёбы» (`frontend/learning/chat/src/my-study/study-hub.view.ts`): SC-5 — дата в зоне человека (D-90), без года.
- `studyStalledTask`: заголовок и `notice` для «не начинал» (SC-8): `⚠️ Поток «{streamTitle}» идёт {days} дн., а учёба ещё не начата` / `поток «{streamTitle}» идёт {days} дн., а учёба ещё не начата`; `days` — сутки от запуска вверх.
- Сообщение о закрытии окна (UI `peer-review`): SC-6 шаг 3 — студенту и ментору; несколько адресатов — «Написано: N из M.».
- Снимки цепочки простоя после переноса часа — тексты и даты не сдвигаются (сдвиг — стоп).

### Скрипт (Sonnet, по образцу `scripts/stream-signals.ts`)

- `scripts/tasks-touches.ts` — только чтение `DB_DIR`: на ближайшие 09:00 — сколько сводок (по исполнителям, видам), вестей ждущим (по `what`), сообщений о закрытии окон и закрытий `expired`; печать отчёта, записи нет. Строка в `docs/guides/ops/commands.md`, если там есть раздел служебных скриптов.

## Случаи для тестов (test-designer)

- `noticeWaiting`: первое напоминание → `waitNoticed(first)`; второе — `first: false`, `days` от «ждёт с»; дело решено до реакции → ничего; смена ментора → не `first` (эпизод, Ф1); повторная просьба после отказа → `first`.
- `reinstated`: прошедший программу без итога → дело итога, тихо; не прошедший → нет.
- Цепочка: старт 1 дек. 19:00, записан до запуска, нет занятий → дело 3 дек. 09:00 (не 2 дек.); принят в идущий поток 1 дек. → прежнее правило; одно занятие было → прежний текст.
- Час обхода: даты прогноза цепочки в текстах — прежние дни.
- `expired` → сообщение тому, кто не написал; написавшему всё — нет; ментор и студент — свои тексты; «Написано: N из M».
- Хаб: три строки SC-5; нет момента — строка без даты (не падает).
- Скрипт: фикстура → ожидаемые числа; файл не меняется.

## Документы

- Концепция `platform/domain/docs/task.md` — § 23 (первый потребитель события задач у владельца), § 37 (напоминания от момента дела; `remindedAt`, `expiresAt`), § 41 (истёкшее закрывает `remindTasks`).
- D-DEBT-55 (`docs/roadmap/debt/product.md:134`) — снять по критерию (тесты реакции и счёта есть).
- `docs/roadmap/tasks-system.md`, «Открытые вопросы» п. 1–3 — ответ этой работы (сводка, повтор, без повторных окон), снятое напоминание организаторам — убрать.
- `bun run docs:gen`; разница `docs/state/` — в коммит. Мутации — `bunx dmg-core mutate --report`, строки — в `mutations.md`.

## Что сдать

- `CI=true bun run check` — pass; время и число тестов.
- Убыль тестов, отклонения, снимки (сдвиг сверх SC-4…SC-10 — нет).
- Коммиты в `tasks-touches`, русский, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push нет.
- Сдачу пиши **в этот бриф** разделом `## Сдача` (Сделано, Отступления, Пробелы); `tasks.md` и журнал не трогать.

## Стоп и вопрос менеджеру

- Текст сверх образцов spec; сдвиг снимков цепочки после переноса часа.
- Новое поле в записях студента, потока или окна; миграция.
- Новое ребро модулей (кроме существующих зависимостей от `task`).
- Нехватка `dmg-core`/`dmg-ui` — черновик заявки в `requests/`, стоп.
- `node_modules`, `data/`, деструктивный git — нет.

## Сдача

Коммиты: `94ec4e169` (весть ждущему, закрытие окна, хаб с датой, обход в 09:00), `92afd90ad` («учёба ещё не начата», С1-A; текст ментору, С2-B), последний — мутации, уведомления в приложении бота, сдача. `CI=true bun run check` — pass, 7615 тестов (Ф1 — 7535), 32 с. Мутации — [mutations.md](../mutations.md): 302 → 72 выживших, из них 7 закрыты тестами, 64 ложных, 1 оставлен; виды и Def UI со снимками бота — 135 → 40, 2 закрыты, 38 ложных.

### Сделано

- **`task`:** событие `TaskEvents.expired { kind, key, refs, executorId }` — выпускает `TaskAr.expire` (переход `close`), задание `remindTasks` его публикует; `TaskReminders` — в контракте (для скрипта).
- **`stream`, весть ждущему (SC-4):** `StudentEvents.waitNoticed { studentId, userId, streamId, what, first, days }`; вопрос агрегата `StudentAr.waitingSince(what, awaitsOutcome)` и `noticeWait(…)`; ER `noticeWaiting` на `TaskEvents.reminded` (виды `STREAM_WAIT_TASK_KINDS`; «ждёт итога» — `StudentProgressDqs` по снимку потока, только для `outcome`). Уведомление `waitNoticed` (UI `learning`): тексты SC-4 по `what` и `first`, без названия — без него.
- **Хаб «Моей учёбы» (SC-5):** `StudyRecord.waitingSince`; заявка и «программа пройдена» — с датой в зоне человека, ушедший с просьбой вернуться — строка «⏳ Ты попросился обратно {d} — ждёт решения ментора, бот напишет.» (`listOwnStudents.returnAskedAt`).
- **`openOutcomeDueTask` на `reinstated`** (SC-10, D-DEBT-55 п. 1): только если запись ждёт итога, тихо; D-DEBT-55 снят.
- **Обход простоя в 09:00 (SC-7):** `INACTIVITY_SWEEP_AT = { hour: 4, minute: 0 }`; 25 тестов цепочки переписаны на 04:00 UTC; тексты и даты в снимках не сдвинулись.
- **«Учёба ещё не начата» (SC-8, С1-A):** `StreamState.launchedAt` (необязательное, ставит `StreamAr.activate`, наружу не отдаётся); цепочка: `activeSince` = `launchedAt` и занятий нет → отметка студенту на первом обходе после суток от запуска (`WARN_NOT_STARTED_AFTER_DAYS = 1`); `getStudentIdle.notStartedDays` — сутки от запуска вверх; `studyStalledTask` — вид «не начинал» (`data.view`, ветка `by`), конец паузы важнее; снимки карточки и «Нового дела» — дословно SC-8.
- **Окно отзывов (SC-6, шаг 3, В4):** `ReviewCampaignEvents.windowMissed`, `ReviewCampaignAr.noticeMissed`, ER `noticeWindowMissed` на `TaskEvents.expired`; уведомление `reviewWindowClosed` (UI `peer-review`): студенту «Отзыв ментору не написан.» / «Написано: N из M.», ментору «Отзыв о подопечном не написан: {имя}.» (С2-B).
- **Уведомления в приложении бота:** `waitNoticed` и `reviewWindowClosed` внесены в `OpenSchoolBotUiAppDef.notifications` — без этого бот их не слал бы (нашли снимки SC-4/SC-6 на настоящем уведомителе при разборе мутантов получателя).
- **Скрипт** `scripts/tasks-touches.ts` (только чтение): на ближайший прогон `remindTasks` — закрытия по сроку, сообщения окон, сводки, вести ждущим (по видам, первые); 5 тестов.
- **Знание:** `platform/domain/docs/task.md` (§ 3–5, 7), `stream.md` (весть, реакция итога, обход 04:00, «не начинал», `launchedAt`), `peer-review.md`; `platform/ui/docs/learning.md`, `peer-review.md`; `docs/roadmap/tasks-system.md` (открытые вопросы 1–3 сняты); D-DEBT-55 снят; `docs/state/`.

### Отступления

- `waitNoticed` несёт `studentId` (нужно уведомлению и сверке), а не только `userId`, `streamId`.
- `windowMissed` несёт `closedAt` (момент), а не `closedOn`: день по зоне человека считает код уведомления (D-90). Вместо `missing` — `role`, `subjectId`, `written`, `total`; имя подопечного читает уведомление.
- `returnAskedAt` — в выходе `listOwnStudents`, не в `StudentView` (вид публичный).
- Примеры уведомлений без названия потока (`noTitle`) — сверх образцов: чтение потока может не пройти.
- «Программа пройдена» на хабе — без даты: в образце SC-5 даты нет.
- Признак «не начинал» — в чтении (`getStudentIdle.notStartedDays`), а не в событии `inactivityWarning`: карточка дела читает простой сама, текст растёт с днями.
- `launchedAt` не в `StreamView`: потребитель один — цепочка простоя (`StudentIdleFacts`).
- Данные `studyStalledTask`: новое поле `view` (`pauseEnded` | `notStarted`) — ветка из трёх видов (вложенных веток нет, D-UI-201); `pauseEndedOn` остался для подстановки.
- Конец паузы в 19:00 UTC обрабатывается следующим обходом — через 9 ч (принято координатором, spec § 3 SC-6, § 6); ранний порог (00:00–09:00 школы) срабатывает в 09:00 того же дня.
- Контракты `task`, `stream`, `peer-review` экспортируют то, что читает скрипт (ARC-04); `frontend/peer-review/logic` объявил `@o-scl/kernel` (ARC-14), `bun.lock` — `--lockfile-only`.

### Красный запуск новых тестов

Запуск до кода, по слоям; строки — из вывода `bun test`:

- **`task` домен:** `43 pass / 1 fail` (`expire` — событие `expired`); `RemindTasksJob` `6 pass / 1 fail`.
- **`stream` домен:** `StudentAr.noticeWait` — `0 pass / 9 fail`; «не начинал» и `launchedAt` — `107 pass / 4 fail` (2 — `student.ar.not-started`, `activate`, разбор записи потока).
- **`peer-review` домен:** `noticeMissed` — `22 pass / 5 fail`.
- **Прикладной:** `NoticeWaitingEr`, `NoticeWindowMissedEr` — `error: Cannot find module`; `OpenOutcomeDueTaskEr` (`reinstated`) — `3 pass / 3 fail`; `ListOwnStudentsUc` — `4 pass / 1 fail`; `GetStudentIdleUc` — `18 pass / 1 fail` (схема выхода срезала поле).
- **UI:** коды уведомлений — `error: TODO: реализовать загрузку` (2 и 4 теста); вид хаба — `15 pass / 3 fail`, код хаба — `102 pass / 3 fail`; `studyStalledTask` «не начинал» — `26 pass / 2 fail`; снимки — `CI=true`: `Snapshot creation is disabled in CI environments` (весть — 8, окно — 5, хаб — 3, SC-8 — 2, SC-4/SC-6 на уведомителе — 2, до них — `уведомление не доставлено`: уведомлений не было в приложении бота); текст ментору С2 — `596 pass / 1 fail`.
- **Скрипт:** `error: Cannot find module './tasks-touches'`.
- **Без красного:** факт `launchedAt` в `StudentIdleFacts` (писался вместе с кодом; поведение — `GetStudentIdleUc`, красный выше); тесты скрипта по мутантам (сбой чтения, граница часа, эпизод, `first`) — проверены ручной мутацией: каждый мутант роняет тест.

### Убыль тестов

Удалённых нет. Переписаны 25 тестов цепочки простоя и пауз на час обхода 04:00 UTC (`student.ar*.test.ts`, `get-student-idle.uc.test.ts`, `take-pause.uc.test.ts`, `scripts/pause-preview.test.ts`, `scripts/lapse-preview.test.ts`) — то же поведение, новые моменты; тексты и даты дней в снимках прежние. Тест `expire` и «истёкшее без событий» `RemindTasksJob` теперь ждут событие `expired`; «`activate`» — ещё и `launchedAt`.

### Пробелы

- **Формат хранения потока:** `StreamState.launchedAt` — новое необязательное поле (С1-A, миграции нет); гейт подсказал взгляд data-keeper. Откат: прежний код поле отбрасывает при разборе и теряет при записи — после повторной выкатки поток без `launchedAt` получает прежнее правило 3-го дня (plan § 5). Потоки, запущенные до выкатки, правила «не начинал» не получают.
- **Уведомление вне приложения:** нет проверки «уведомление набора не подключено ни к одному приложению UI» — пропуск нашёлся только тестом на настоящем уведомителе. Заявку не подаю (D-DEBT-58: не на каждый случай) — решение за координатором.
- **Скрипт, ветка «итог»:** фикстура не содержит записи, ждущей итога; правило то же, что у `NoticeWaitingEr` (там покрыто).
- **Скрипт, `first` при двух исполнителях одного дела** в одном прогоне может посчитаться дважды (отчёт — оценка).
- `mentorTold` `>` → `>=` после переноса часа тестами не различим (обход теперь не совпадает с концом суток).
- `scripts/pause-preview.ts`, текст «в первую ночь» — не тронут (скрипт другого выпуска).
