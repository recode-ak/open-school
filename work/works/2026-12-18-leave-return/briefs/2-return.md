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

### Сдача исполнителя Ф2

**Статус:** готово. Коммиты: `9d0ba7137` (хвосты ревью Ф1 V2–V4), `0038dbe88` (домен), `4991c717d` (прикладной), `1a9a1d7cb` (чтения своё и ментора), `2da1384b4` (правка домена по e2e — отступление 8), `4b0dabdb5` (UI, снимки, e2e), `5945e2dbd` (скрипт, концепция), `4be891841` (тесты выживших мутантов, порядок снимков); этот раздел — следующим коммитом.

**Сделано.**
- Хвосты ревью Ф1: V2 — ссылки в комментариях `student.ar.test.ts` и `scripts/prior-sweep.ts` на `StudentIdleChain`, `MentorKeepRule`, `StudentAr.noticeInactivity`; V3 — `IdleRecord` в `student-idle-chain.types.ts`, `KeepRecord` в `mentor-keep-rule.types.ts`; V4 — комментарий `pauseAt`. V5 — не правил (бриф).
- Домен: поле `returnRequest` (`student.state.ts`); `StudentAr.requestReturn`, `declineReturn`, `hasPendingReturn`, `pendingReturnAt`, `lastReturnDecline`; `reinstate` снимает поле и ставит `onRequest`; `isTerminal`, `endedAt` (К-9, К-19); события `returnRequested`, `returnDeclined`, `reinstated.onRequest`; ошибки `RETURN_PENDING`, `RETURN_NOT_PENDING`, `RETURN_REQUEST_CLOSED`; правило `streamRunningForReturn`; UC Def `requestReturn`, `declineReturnRequest`; вид дела `stream.returnRequest`, `ReturnRequestTask`; реакции `openReturnRequestTask`, `closeReturnRequestTask`, `closeCompletableTask` + `returnRequested`, `openCompletableTask` + `returnDeclined`; ветка сверки; `StreamMembersDqs.requests()` (заявки и просьбы, тип `PendingRequest`) и `blockers`; выводы `getStudentInStream.returnRequest`, `listEnrollmentRequests.return`.
- Прикладной: UC `requestReturn` (запись — своя самая новая, `OwnStudentDqs`), `declineReturnRequest`; две реакции; `StudentRepo.findReturnRequested` (фейк, JSON); ветка `returnRequest` в `syncStudentTasks`; чтения.
- UI: сторис `requestReturn` (экраны `returnRequestConfirm`, `returnRequestSent`) и `decideReturnRequest` (экран `returnRequest`, вклад `returnRequestTask`, уведомление `returnDeclined`); `streamCard` — поле `left`, действие `askReturn`, «📝 Записаться» у ушедшего из идущего потока скрыта, набор не тронут; `enrollmentRequests` — строка `↩️ имя — дата` ведёт на экран просьбы; `studentReinstated` — `onRequest`; `studentLapsed` — строка о кнопке и ссылка на подтверждение; общие тексты — `shared/return-request-data.ts`; регистрации в UI-модуле, коде, видах, приложении бота.
- Скрипт `scripts/leave-return.ts` (+ тест): отчёт, `--rollback [--apply]`, порядок отката плана § 5 — в JSDoc.
- Концепция `platform/domain/docs/stream.md` § 2 (просьба), § 9 (конец участия); `docs/state/` — `bun run docs:gen`.
- e2e `runners/bot/tests/e2e/streams-return.e2e.test.ts`: «перестал учиться → просьба → принял», «→ отклонил → просьба с карточки снова».

**Отступления:**
1. **Две сторис вместо одной `request-return`:** `requestReturn` (студент) и `decideReturnRequest` (ментор). Вход из «📨 Заявки» по UI-03 — только на старт связанной сторис, а сторис по NM-01 живёт в папке своего имени; экран ментора стал стартом своей сторис. `returnDeclined` и вклад — в `decide-return-request/` (C-DEBT-114).
2. **Карточка дела — пустая строка между фактами и «👤 Кто»** (вёрстка сервиса «Мои задачи», `my-tasks.view.ts`, как у всех дел); в образце SC-5 п. 2 её нет. Экран просьбы из «📨 Заявки» свёрстан по образцу — без неё, «Принять» и «Отклонить» одним рядом; вместо «↩️ Главное меню» — автокнопка «Назад».
3. **Строки, составленные из образцов (сверх spec):** «🚪 Ты перестал учиться в этом потоке — прогресс сохранён.» (без прогресса), «🚪 Ты перестал учиться в этом потоке. Поток завершён — …» (у SC-4 п. 6 — только «покинул»); `returnDeclined` без названия — «🚫 Ментор не принял просьбу вернуться в поток.»; решённая просьба на экране — «↩️ Просьба вернуться» и текст `RETURN_NOT_PENDING`; «⏳ Ждёт: с сегодня» — слово сервиса задач. Новые подсказки и описания Def — тексты помощи. Снимков с ними нет, кроме решённой просьбы и `noTitle`.
4. **Заметки гонки у подтверждения** — `notes` экрана с `label` ошибок домена (`RETURN_PENDING`, `RETURN_REQUEST_CLOSED`, `STUDYING_THIS_STREAM`); `NOT_ABANDONED`, `NOT_FOUND` — без заметки, экран перечитан, кнопки просьбы уже нет (она видна только у ушедшей записи без ждущей просьбы).
5. **«Уже решено» у дела** — `REQUEST_DECIDED_NOTES.decided` и для `NOT_FOUND` (у заявки — «заявка не найдена», к просьбе не подходит); отказы разведены по вариантам: «Принять» — `NOT_ABANDONED`, «Отклонить» — `RETURN_NOT_PENDING` (иначе ошибка не из `errors` UC); поток не идёт — `label` `RETURN_CLOSED` как есть.
6. **`StreamsFacts.now`** — часы приложения в код потоков: экран просьбы считает «Ждёт N дн.»; бот передаёт `appClock` (как `tasksCodes`).
7. **Причина отказа — не в `StudentView`:** `getStudentProgress` — `allowAll` (план § 6). Своя просьба — `getStudentInStream.returnRequest` рядом с записью, ментору — `listEnrollmentRequests.return`; «как ушёл» — `abandonDetails` вида записи.
8. **Правка домена по e2e:** часы не позже прошлого отказа (часы мира стоят, на сервере — сдвиг часов) — `requestReturn` ставит момент `declined.at + 1`. Иначе событие ушло, дело открыто, а просьба не ждёт: «📋 Новое дело.» без строки, «можно завершить» не закрыто. Поле то же.
9. **Выпускник и заявка просятся — `NOT_ABANDONED`** (бриф: «отказ», код не назван).
10. **`returnDeclined` — в `notifications` приложения бота** (`open-school-bot.ui-app.ts`): без этого сообщение не уходило, нашёл e2e.
11. **`studentLapsed`** — прочий текст не тронут (Ф4): рядом с новой строкой остаётся «в этот поток — напиши ментору»; ссылка «Карточка потока» — прежняя, без «📋» образца SC-2.

**Проверки.**
- `CI=true bun run check`: база Ф2 (после `9d0ba7137`) — 38.8 с, 7208 тестов (1 fail — `scripts/arch-check.test.ts`, таймаут 5000 мс под параллельной нагрузкой, отдельно проходит); итог — 35.9 с, 7388 тестов, 0 fail, все шаги `ok` (в одном из промежуточных прогонов тот же таймаут `arch-check.test.ts`).
- Красные до кода: домен — 29 fail (`ar.requestReturn/declineReturn/hasPendingReturn is not a function`, `streamRunningForReturn` нет, ожидания `blockers`, дней и ритма, нет модуля `return-request-task`), затем 2 (`pendingReturnAt`, вид без поля) и 1 (часы — `Expected …001, Received …000`); прикладной — 13 (нет модулей UC и реакций, счёт сверки, `findReturnRequested`, признак строки), затем 4 (выводы чтений); UI — карточка 81/81 и подтверждение 12/12 («код экрана не задал done у действия askReturn/request»), «Отправлена» 4/4, вклад 28/28 (`Cannot destructure property 'card'`), экран просьбы 16/16, `enrollmentRequests` 1, `returnDeclined` 3 (`TODO`, `links is not a function`), `studentReinstated` 1, `studentLapsed` 1; скрипт — `Cannot find module './leave-return'`. Сразу зелёными (написаны после Def): случаи реакций «можно завершить» и граница `hasPendingReturn` в момент отказа.
- Снимки: прогон с `CI=true` до `-u`. Изменены 3 — `studentLapsed lapsed/long/afterPause`: + строка `↩️ Попроситься обратно — ментор получит просьбу; примет — продолжишь с того же шага` и кнопка `[↩️ Попроситься обратно]` (SC-2). Новые: превью 18 (карточка — `left`, `lapsed`, `leftNoProgress`, `returnPending`, `returnDeclined`, `leftClosed`; подтверждение, «Отправлена», `enrollmentRequests withReturn`, экран просьбы ×4, `studentReinstated onRequest`, `returnDeclined` ×4), карточки дел ×3 и «Новое дело» ×3. Сверены с SC-2, SC-4 п. 1–4, 6, SC-5 п. 1, 2, 4, 5, SC-6 п. 2, 3: дословно, кроме отступлений 2, 3. Порядок записей `.snap` восстановлен — разница только новые и изменённые.
- Потребители `reinstated` (`dmg-core show`): `closeLeftCampaign`, `closeReviewTasks`, `closeCompletableTask`, `closeReturnRequestTask`, уведомление — `onRequest` читает только уведомление.
- Не тронуто: тексты ухода, группа, `reenroll`, набор в карточке.

**Мутации** — `mutations.md`, 2 строки Ф2: 209 мутантов, убито 182, выжило 22, отсеяно типами 5; перепрогон скрипта — 67/64/3. Ложных 4: `stream-members.dqs.ts:156` `<`→`<=` (порядок по `uuid` при равной дате — `uuid` не совпадают) и вход `import.meta.main` скрипта (`Bun.argv`, `DB_DIR`).

**Пробелы:**
1. 18 выживших в `scripts/leave-return.ts` — тексты отчёта, ветки «файл не по форме», «не JSON», `>=`→`>` у «отклонена» → тесты `leave-return.test.ts` (граница — отказ в момент просьбы; ручная мутация — 1 fail); перепрогон — выживших по делу нет.

**Удалённые и изменённые тесты.** Удалённых нет.

| Тест | Что защищал | Почему изменён |
|---|---|---|
| `backend/stream/.../sync-student-tasks.job.test.ts` — счёт `processed` 4→5 и 3→4, имя «четыре вида…» → «все виды…», список видов | сверка всех видов одним прогоном | новый вид `returnRequest` |
| `platform/domain/.../stream-members.dqs.test.ts` — помощник `ids` | порядок заявок | `requests()` отдаёт `PendingRequest` (`student`, `requestedAt`, `isReturn`) |
| `frontend/.../student-lapsed.ncode.test.ts` «ссылка — карточка потока» | ссылка сообщения | ссылок две: подтверждение просьбы и карточка (SC-2) |
| `frontend/.../enrollment-requests.scode.test.ts` — тип строки | данные строки | строка просьбы несёт `return: true` |
| `streams-world.test-kit.ts` — отказ решения по UC | гонка решающих | `declineReturnRequest` отказывает `RETURN_NOT_PENDING`, заявки — прежним `REQUEST_NOT_PENDING` |

**Сомнения.**
- Отступления 2 и 3 — за менеджером: экран просьбы и карточка дела свёрстаны по-разному (экран — по образцу, дело — по сервису задач).
- Правка домена (отступление 8) — сверх брифа, поле и контракт те же.
- «📋 Новое дело» о повторной просьбе — та же строка, что у первой; что ментор уже отказывал, видно только на карточке (О-2).

**Хвосты.**
- V5 (`takePause` строит вычислитель шесть раз) — в итог, бриф.
- release-check (строки «что увидят на лежащем, что потеряет откат, команды скрипта») — на закрытии работы, план § 5.

#### Правки ревью

По `reviews/f2-review.md`; V5, V6 не правил (решения менеджера: release-check и итог).

- **V1** `0713fcd37` — `declineReturn` ставит `declined.at = Math.max(at, request.at)`: равный момент решает просьбу. Тест «отказ, когда часы не позже просьбы, — не ждёт» (`student.ar.return.test.ts`) сначала красный: `hasPendingReturn` — `Expected: false, Received: true`.
- **V4** `a57642460` — `isSelf`: текст отказа и описание политики называют просьбу вернуться; `canDecideRequest` — «…по заявке или просьбе вернуться» (сверх названного ревью, тот же устаревший текст). `docs/state` — в коммите V2.
- **V3** `52f04249b` — `ReturnLeft` перенесён в `frontend/streams/logic/src/shared/`: `how(запись)`, `progress(ответ)`, `of(ответ)`; карточка потока и решение ментора берут его, `LEFT_HOW` карточки удалён. Общего формата «⏳ Ждёт» и счёта дней нет (`my-tasks.view.ts`, `my-tasks.scode.ts` — внутри модуля задач, наружу не отданы) — оставлено, в итог.
- **V2** `7ae20a70c` — подтверждение (`returnRequestConfirm`) читает и поток (`GetStreamUcDef`); просить не о чем — данные состояния и только «📋 К потоку»: просьба ждёт — строка карточки «⏳ Ты попросился обратно … — ждёт решения ментора, бот напишет.»; поток завершён или в архиве — строка SC-4 п. 6 по тому, как ушёл; запись снова учится — «Ты уже учишься в этом потоке» (отказ SC-4 п. 5). Строки ушедшего — общий `LeftLines` (`frontend/streams/chat/src/shared/left-lines.ts`) карточки и подтверждения. Новых слов нет. Выпускник или записи нет — прежний вид (вопрос без кнопки): утверждённой строки для них нет; вход — только по старой кнопке после возврата и выпуска. Красные до кода — 4 теста данных (`{}` вместо состояния). e2e В-2 — старая кнопка при ждущей просьбе.
- **Снимки:** прежние не сдвинулись (прогон `CI=true` до записи — падали только 3 новых); новые — `returnRequestConfirm pending/closed/studying`, тексты — строки карточки и отказа (у `closed` — составленная строка «перестал», принятое отступление 3).
- **Гейт** `CI=true bun run check` после правок — 28.6 с, 7395 тестов, 0 fail.
