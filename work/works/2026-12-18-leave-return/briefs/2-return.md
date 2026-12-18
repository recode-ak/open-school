# Бриф Ф2 «Просьба вернуться»

**Вход:** [spec.md](../spec.md) — SC-2 (кнопка), SC-4…SC-8, SC-14; критерии К-1…К-10, К-18, К-19; модель — § 4 (лента п. 1–3, 8; таблица; трассировка); раздел 5 (О-2, принятие по просьбе — решения Нурболата). [plan.md](../plan.md) — §§ 1 (П-2, П-3), 2, 3, 5, 6, 7, «Ф2». Факты кода — [reviews/facts.md](../reviews/facts.md). Ф1 сдана: агрегат разобран (`StudentIdleChain`, `MentorKeepRule`, `StudyPauseRule`). Режим — новое поведение. Образцы текста утверждены: формулировки — дословно из spec, сдвиг — стоп.

**Навыки:** домен и прикладной — `node_modules/dmg-core/docs/guides/index.md`; UI и каналы — `node_modules/dmg-ui/docs/guides/index.md`; правила проекта — `docs/guides/architecture/rules.md`; команды — `docs/guides/ops/commands.md`. Код — классы с ответственностью и API, типы — в `*.types.ts`. `biome check` и `tsc --noEmit` не глушить.

## Первым шагом — хвосты ревью Ф1

`reviews/f1-review.md`: V2 — устаревшие ссылки в комментариях `student.ar.test.ts:1510`, `:1593`, `:3326` и `scripts/prior-sweep.ts:33` (на `StudentAr.dueNotices`/`lapseStep`/`studyGoes` — теперь `StudentIdleChain`); V3 — типы `IdleRecord` и `Pick` в `MentorKeepRule` — в `mentor-keep-rule.types.ts`; V4 — комментарий `pauseAt` (`student.ar.ts:1623`). Поведение не меняется; отдельным коммитом. V5 (`takePause` строит вычислитель шесть раз) — не правим, в итог.

## Контракт

### Домен (`platform/domain/src/stream`)

- **Поле** `StudentState.returnRequest?: { at, leftAt, declined?: { at, reason } }` (`student.state.ts`, `v.optional`, описания полей по-русски). Ждёт — поле есть и `declined` нет или `declined.at < at`. «Да» Нурболата — на это поле; другое поле или миграция — стоп.
- **`StudentAr`:**
  - `requestReturn(at)` — только `abandoned` без ждущей просьбы; первая просьба — `leftAt = endedAt()`, повторная — `leftAt` прежний, `at` новый, `declined` прежний остаётся (О-2). Событие `returnRequested { studentId, userId, streamId }`. Статус не меняется (`changeRecord`).
  - `declineReturn(reason, at)` — только ждущая; `declined = { at, reason }`; событие `returnDeclined { …, reason }`.
  - `hasPendingReturn()`, `lastReturnDecline()` (для О-2 и карточки) — вопросы.
  - `reinstate` — снимает `returnRequest`; ждала просьба — `reinstated` с `onRequest: true`.
  - `isTerminal()` — ушедший с ждущей просьбой — не `settled` (К-9).
  - `endedAt()` — у ушедшего с `returnRequest` — `leftAt` (К-19).
- **События:** `StudentEvents.returnRequested`, `returnDeclined` (новые); `reinstated` — необязательное `onRequest: boolean` в payload.
- **Ошибки:** `RETURN_PENDING` «Просьба уже отправлена — ждёт решения ментора»; `RETURN_NOT_PENDING` (ментору, гонка) «Просьба уже рассмотрена»; `RETURN_REQUEST_CLOSED` «Поток уже не идёт — вернуться в него нельзя». Просьба по живой записи — `STUDYING_THIS_STREAM` (как есть, «Ты уже учишься в этом потоке»).
- **Правило** `streamRunningForReturn` — условие `streamRunning`, ошибка `RETURN_REQUEST_CLOSED`.
- **UC Def:** `RequestReturnUcDef` (`requestReturn`, `callers: ['user']`, policy `isSelf`, правило выше, вход `{ streamId, studentId }`, `emits: [returnRequested]`); `DeclineReturnRequestUcDef` (`declineReturnRequest`, policy `canDecideRequest`, вход `{ streamId, studentId, reason }` — `reason`: подпись `Причина отказа`, подсказка `Её увидит человек, который просился обратно`; `emits: [returnDeclined]`). Принятие — `reinstateStudent` как есть (П-2).
- **Дело:** `STREAM_TASK_KINDS.returnRequest = 'stream.returnRequest'`, `refs` `{ studentId, userId, streamId }` (`stream-tasks.types.ts`), конверт `ReturnRequestTask.of(refs, mentorId)` — ключ `studentId` (образец `enrollment-request-task.ts`).
- **Реакции:** `openReturnRequestTask` (`on: [returnRequested]`, громко); `closeReturnRequestTask` (`on: [reinstated, returnDeclined]`); `closeCompletableTask` — и на `returnRequested`; `openCompletableTask` — и на `returnDeclined`.
- **Сверка** `syncStudentTasks` — вид `returnRequest`: записи с ждущей просьбой, тихо.
- **`StreamMembersDqs.blockers`** — ждущая просьба считается в `requests`.
- **Выводы:** `getStudentInStream` — у записи: как ушёл (`self` / `platform` / прочее), просьба (`pending` с датой / последний отказ с датой и причиной); `listEnrollmentRequests` — ждущие просьбы с признаком `return` (имя, дата).

### Прикладной (`backend/stream`)

UC `requestReturn` (запись — своя самая новая в потоке, `OwnStudentDqs`; `studentId` входа должен ей совпадать), `declineReturnRequest`; реакции; ветка сверки; `reinstateStudent` — без новой логики (снятие просьбы и признак — в агрегате).

### UI (`platform/ui`, `frontend`)

Новая сторис `request-return` (`platform/ui/src/streams/request-return/`, код — `frontend/streams/*/src/request-return/`): новые уведомления — только в папке своей сторис (C-DEBT-114).

- **`streamCard`** у ушедшего (поток идёт): строки SC-4 п. 1, 4 и SC-6 п. 3 по состоянию просьбы, кнопка `[↩️ Попроситься обратно]`; «📝 Записаться» у ушедшего в идущем потоке скрыта. Поток не идёт — строка SC-4 п. 6, кнопки нет. Набор — не трогать (Ф3).
- **Экран-подтверждение** `returnRequestConfirm` — один на оба входа (карточка — `to`, сообщение «перестал учиться» — `links`): текст SC-4 п. 2, кнопки `[↩️ Попроситься обратно]` (uc `requestReturn` → экран «Просьба отправлена») и `[📋 К потоку]`. Отказы — заметкой (SC-4 п. 5).
- **Экран «Просьба отправлена»** — SC-4 п. 3.
- **Плаг** `returnRequestTask` и **экран** `returnRequest` (из «📨 Заявки»): SC-5 п. 2 (с О-2), «✅ Принять» (`reinstateStudent`, подтверждение SC-5 п. 3, итог `✅ Просьба принята: … снова в потоке.`), «❌ Отклонить» (`declineReturnRequest`, итог `❌ Просьба отклонена: … получит причину.`), «👤 Профиль». «📋 Новое дело» — SC-5 п. 1.
- **`enrollmentRequests`** — строка `[↩️ Тимур Ахметов — 14.12.2026]`, ведёт на экран `returnRequest`.
- **`returnDeclined`** (уведомление студенту) — SC-6 п. 2.
- **`studentReinstated`** — `onRequest` → «…ментор принял твою просьбу.», иначе прежний текст (SC-5 п. 4, SC-7).
- **`studentLapsed`** — только строка `↩️ Попроситься обратно — ментор получит просьбу; примет — продолжишь с того же шага` и кнопка-ссылка на экран-подтверждение; остальной текст — Ф4.

### Скрипт и сборка

- `scripts/leave-return.ts` по образцу `scripts/stream-signals.ts` (+ тест): без флагов — отчёт (записи с просьбой, открытые дела `stream.returnRequest`); `--rollback` — что закроет; `--rollback --apply` — закрывает дела (через `JsonFile`, с вопросом). Порядок отката — plan § 5 — в JSDoc скрипта.
- Регистрация в модулях, проводка бота, снимки.

## Случаи для тестов (test-designer)

Красный — до кода, запуском; «чем падает» — в отчёте.

1. `requestReturn`: ушедший сам / по сроку / старая `who: mentor` — да; живая, выпускник, заявка — отказ; ждущая — `RETURN_PENDING`; после отказа — да, `declined` прежний сохранён, `leftAt` прежний.
2. `declineReturn`: ждущая — да; не ждущая — `RETURN_NOT_PENDING`.
3. `reinstate` при ждущей — просьба снята, `onRequest: true`; без просьбы — признака нет.
4. `isTerminal` и `blockers` с ждущей просьбой; `studentsSettled` отказывает; после отказа — снова `settled`.
5. `endedAt` у записи с просьбой — `leftAt` (К-19); «дни в обучении» (`StudentProgressDqs`) и ритм (`UserStudyDqs`) — те же, что до просьбы.
6. Запись без `returnRequest` (прежняя) — `hasPendingReturn` нет, `isTerminal` и `endedAt` прежние (К-18).
7. UC: чужая запись — отказ политики; поток не идёт — `RETURN_REQUEST_CLOSED`; отклонить — только ментор потока.
8. Реакции: просьба → дело громко, `completable` закрыто; принять/отклонить → дело закрыто; отказ → `completable` пересчитан; сверка — ждущие просьбы.
9. Гонка: дело осталось после принятия — «Принять» даёт `NOT_ABANDONED`, заметка, «Мои задачи» перечитаны (план § 7).
10. UI — снимки бота по SC-4 (карточка: ушёл, перестал, без прогресса, ждёт, отказ, поток завершён), экран-подтверждение, «Просьба отправлена», дело (сам / перестал / нейтрально / с прошлым отказом, без ника, без прогресса), «📋 Новое дело», экран просьбы, строка в «📨 Заявки», `returnDeclined`, `studentReinstated` (оба), `studentLapsed` с кнопкой. Разница до `-u` — в отчёт; сверх SC — стоп.
11. e2e — путь «перестал учиться → попросился → ментор принял» и «→ отклонил → попросился снова» по образцу `runners/bot/tests/e2e/streams-lapse.e2e.test.ts`.
12. Скрипт: отчёт на фикстуре; `--rollback --apply` закрывает только `stream.returnRequest`.

## Риски

- Гонка реакций дела — план § 7.
- `onRequest` в `reinstated`: потребители события (`peer-review`, группа, дела) поле игнорируют — проверь `bunx dmg-core show open-school/stream/student/reinstated`.
- Доступ (план § 6) — ревью Ф2 с листом security-auditor.

## Границы и документы

- Не трогать: тексты ухода (`DROP_STUDY_AFTER`, `stalled-data`, `pause-data`, остальной текст `studentLapsed`), группа, `reenroll` — Ф3 и Ф4.
- Концепция модуля `platform/domain/docs/stream.md` — раздел о возврате (просьба, поле, дело); `docs/state/` — `bun run docs:gen`.
- Мутации — `bunx dmg-core mutate --base <SHA базы Ф2> --report work/works/2026-12-18-leave-return/mutations.md <изменённые файлы>`; выживший по делу — тест.

## Что сдать

- `CI=true bun run check` — pass; время и число тестов (база Ф2 — после правок ревью Ф1).
- Убыль тестов — «что защищал → где покрыто»; отклонения — списком с причиной.
- Коммиты в ветку `leave-return` слоями или одним; сообщения на русском, со строкой `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push нет.
- Отчёт — разделом «Сдача исполнителя Ф2» в конце этого файла; менеджеру — коротко в ответ.

## Стоп и вопрос менеджеру

- Текст сверх образцов spec, сдвиг снимков сверх SC.
- Другое поле в записях, миграция.
- Новая связь модулей.
- Нехватка `dmg-core`/`dmg-ui` — черновик заявки в `work/works/2026-12-18-leave-return/requests/`, стоп.
- `node_modules` не править; деструктивный git — нет; `data/` — не трогать (seed — только `DB_DIR=./data/fixtures`).
