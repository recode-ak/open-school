# Бриф Ф2 «Ждущий и потоки»

**Вход:** [spec.md](../spec.md) — SC-4, SC-5, SC-6 (шаг 3, В4-A), SC-7, SC-8, SC-9, SC-10; критерии К-7 (сообщение), К-10…К-16; модель и трассировка — § 4; решения человека В4–В6 — § 5. [plan.md](../plan.md) — §§ 1, 3, 4 «Ф2», 5 (совместимость). Ф1 — [briefs/1-core.md](./1-core.md), её «Сдача» (что уже есть: поля дела, `TaskReminders`, `remindTasks`, `remindersDue`, `reminded`, `expire`). Режим — новое поведение. Образцы текста утверждены человеком: формулировки — дословно из spec, сдвиг — стоп.

**Навыки:** как Ф1 (`node_modules/dmg-core/docs/guides/index.md`, `node_modules/dmg-ui/docs/guides/index.md`, `docs/guides/architecture/rules.md`, `docs/guides/ops/commands.md`). TDD: тест и его запуск (красный, по делу) — раньше кода. Снимки — разница до `-u`, сверка с `CI=true`.

## Первый шаг — сверка (до тестов)

- Вывод `listOwnStudents`: есть ли момент заявки (`enrolledAt` записи-заявки) и просьбы (`returnRequest.at`) — П-6; нет — добавить поле вывода (из записи, без нового поля записи).
- Где у отзывов «кто не написал и сколько из скольких» (`GetMyCampaigns`, прогресс окна) — для сообщения В4-A ментору и студенту (П-8 «Написано: N из M»).
- Как `student-idle-chain.ts` считает простой и где встаёт правило «записан до запуска, не начинал» (`activeSince` = момент запуска потока, `lastStudyAt` пусто).

## Контракт

### `task` (домен и прикладной)

- `TaskEvents.expired { kind, key, refs, executorId }` — выпускает `TaskAr.expire` (задание `remindTasks`, Ф1); описание — потребитель у владельца (отзывы).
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
