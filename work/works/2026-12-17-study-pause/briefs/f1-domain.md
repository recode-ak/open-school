# Бриф Ф1, домен. Пауза в «Моей учёбе»

> Вход — [plan.md](../plan.md) § 3, § 4 Ф1, § 5, § 5а, § 6. Сверено на `6163ee5cd`, `dmg-core` 0.25.1. Триггеры: data-keeper, security-auditor — да; architect — нет. Режим — новое поведение; цепочка простоя без паузы сохраняется (К-15).

## 1. Границы

**Файлы** (узлы — `docs/state/open-school/stream/index.md`). `platform/domain/src/stream/`: `student/student.{state,ar,types,events,errors,policy}.ts`, новый `student/study-pauses.ts`, `student/uc/{take-pause,get-student-idle,get-student-progress,start-session,return-session}.uc.ts` (`take-pause` — новый, `bunx dmg-core gen uc`), `student/er/close-idle-tasks.er.ts`, `study-term.ts`, `school-day.ts`, `stream.module.ts`, `contract.ts`. `backend/stream/src/`: `student/uc/` — те же UC, `student/er/close-idle-tasks.er.ts`, `stream.module.ts`. Тесты — рядом; фикстуры чтений — § 5.

**Вне фазы:** закрытие паузы обходом, `pauseEnded`, `idleMs`, «встык» и «как было», `lapseAfter` — Ф2; `pauseReported`, `mentor` в выходе, менторские поля — Ф3; состав и `standing: 'paused'` — Ф5; e2e, `platform/ui`, `frontend`, `runners` (кроме фикстур) — комната UI. `takePause` — `visible: false`, `true` ставит фаза экрана (`node_modules/dmg-ui/docs/guides/layer-review.md:32`).

**Поиск по признаку** («действие сбрасывает цепочку», «дела простоя уходят»): `git grep -n -E 'сбрасыва\S* цепочк|Сбрасыва\S* цепочк|цепочк\S* (простоя )?сброш|непуст\S* цепочк|[Дд]ела простоя уходят|вернулся к учёбе' -- platform/domain backend/stream ':!*.test.ts'` → `student.ar.ts:1021`, `:1109`, `:1213`, `:1472`, `student.events.ts:187`, `close-idle-tasks.er.ts` (домен `:6`, `:14`; backend `:20`, `:27`); оставить `student.errors.ts:171`. Плюс `student.policy.ts:63`–`:77`.

**Документы:** `platform/domain/docs/stream.md` § 2 (пауза — поле записи, берёт сам, предел за поток), § 8 (занятие кончает паузу); `bun run docs:gen` — +UC, +2 события, +правило, +3 ошибки, `on` реакции, выходы 4 UC (TST-09).

## 2. Было → станет

- Простой идёт (`student.ar.ts:1454`) — + не на паузе: пауза идёт, пока последняя без `ended` и `at < until`.
- Действие студента — + кончает идущую паузу (`study`), `studyResumed` и при пустой цепочке; выход занятия — `pauseEnded`.
- Уход и итог — + кончают идущую паузу (`left`, `outcome`) без своего события.

## 3. Что уже есть

- Образец операции — `StudentAr.keep` (`student.ar.ts:1329`), `KeepStudentUc` (`backend/stream/src/student/uc/keep-student.uc.ts:43`–`:76`: `NOT_FOUND`, срок, `SchoolDay`, `StudentIdleFacts.of`).
- Срок строкой — `StudyTerm.days`, `KeepTermVo` (`study-term.ts:19`, `:35`); дни — `SchoolDay` (`school-day.ts:107`, `:116`, `:138`), зона тестов `Asia/Oral` (`school-day.test.ts:9`).
- Класс над списком записи — `StudySessionLog` (`student/study-session-log.ts`); пара полей под `v.check` — `StudySessionVo` (`student.state.ts:150`); правило с текстом параметром — `isStreamMentor` (`student.policy.ts:26`).
- Тесты-образцы: откат — `student.state.test.ts:116`, вид — `student.ar.test.ts:1241`. Ответ Ar проходит `SessionSwitchDcs` как есть (`session-switch.dcs.ts:52`).
- Долг с триггером Ф1 — нет.

## 4. Контракты

**Хранение.** `StudyPauseVo`: `takenAt`, `until` (начало дня школы после последнего), `extensions` (int ≥ 0), `ended?: { at, by }` (`by` — `term`|`study`|`left`|`outcome`; одно поле — `v.check` не нужен, § 8, 5); `resumedAt?` — Ф2, `mentorToldUntil?` — Ф3. `StudentState.pauses` — `v.optional(v.array(…))` без умолчания.

**`StudyPauses`** (список + `SchoolDay`): идущая на `at`; последняя кончившаяся (любая без `ended` при `at ≥ until` — `term` в `until`); число; дни = `dayNumber(конец) − dayNumber(takenAt)` (конец — `ended.at`, иначе `until`), не меньше 1; остаток = срок − сумма, не меньше 0; последний день — `SchoolDay.lastDayBefore(until)` (новый: `dayOf(end − 1)`).

**Ar.**
- `takePause({ days, seenUntil? }, facts, day, at)` → `{ result: 'taken'|'extended', until, lastDay }`. Отказы по порядку: не живая или `active` в неидущем потоке — `NOT_STUDYING` (как `keep`, `:1340`); `enrolled` — `STREAM_NOT_STARTED`; `AWAITS_OUTCOME`; живое занятие — `SESSION_RUNNING`; пауза идёт, а `seenUntil` нет или не её `until` — `PAUSE_CHANGED {lastDay}`; `seenUntil` есть, паузы нет — `PAUSE_CHANGED {}`; `days` > остатка — `PAUSE_TOO_LONG {leftDays}`. Новая: `until = startOfDayAfter(at, days)`, `pauseTaken`; продление: от прежнего `until`, `extensions + 1`, `pauseExtended`. Обе — `clearIdle`, без `studyResumed`.
- `pauseState(at, facts, day)`, `pauseEnds(at, facts, day)`.
- `idleGoes(at, facts)` — + не на паузе, для `dueNotices`, `lapseStep`, `lapseDue`, `lapseOutlook`; `stalledCase`, `idleCase` — прежние `(facts)` (§ 8, 1). `hasIdleChain`, `resumeStudy` + `at`: кончают идущую паузу; `drop`, `complete` — тоже. Ответы `startSession`, `returnSession` + `pauseEnded?: {until}`.
- `pauses` — в `v.omit` (`:228`) и в `stateView` (`:1394`).

**Ошибки** (`conflict`): `SESSION_RUNNING`; `PAUSE_CHANGED` `{lastDay?}`; `PAUSE_TOO_LONG` `{leftDays}`; `label` — по `spec.md:580`, без статуса. **События** `pauseTaken`, `pauseExtended` — payload по таблице плана § 3 «События»; описание `studyResumed` + пауза. **Политика:** `canPause` — `Rule.of` своим именем, проверка `isOwnedBy`, `denyMessage` «Паузу берёт только сам студент»; то же в описании политики и UC.

**Вход** — `PauseTermVo` (`study-term.ts`, `PAUSE_TERM` 1–90 дн.; сообщение без эха):

| `term` | Итог |
|---|---|
| `1d`, ` 2W `, `90d`, `12w` | принят |
| `0d`, `91d`, `13w`, `999w`, `abc`, `-5d`, `1e3d`, `5d; x`, `５d`, пусто | отказ схемы |

**UC `takePause`:** `command`, `callers: ['user']`, `canPause`; вход `streamId`, `studentId`, `term`, `seenUntil?`; выход как у Ar; `errors` — оба `NOT_FOUND` и 6 отказов; `emits` — 2 события. «Как было» Ф2 добавит вариантом `v.union`: вход Ф1 останется верным.

**Чтения** (день — `ГГГГ-ММ-ДД` школы):
- `PauseStateVo` — поля плана § 3 «Чтения» без `asBeforeLastDay` (Ф2); `noneReason` — тем же порядком, что отказы; при любом статусе (К5).
- `PauseEndsVo`: `left`; `week?` при остатке ≥ 7, `twoWeeks?` при ≥ 14; от сегодня или от `until` идущей; нет при `offer: none`.
- `getStudentProgress.progress.pause`, `getStudentIdle.pause` — обязательные; `getStudentIdle.ends?`; `startSession`, `returnSession` — `pauseEnded?: {lastDay}`.

**`closeIdleTasks`:** `on` + оба события → «Учёба стоит» `done`, «не занимается» `cancelled`.

## 5. Случаи

По одному, сверху вниз; Ar, VO — `platform/domain`, UC, ER — `backend/stream`. Красный — «нет метода, кода, поля», если не сказано иначе.

1. `StudyPauses`: дни (по сроку; вернулся на 3-й день — 3; в день взятия — 1), остаток, последний день; истёкшая без `ended` — не идёт, `last` — `term`; две паузы, первая истекла без `ended` — число и остаток верны (data-keeper, а). `SchoolDay.lastDayBefore`.
2. `PauseTermVo` — таблица § 4.
3. `takePause` `2w` при цепочке простоя: `until` 2026-06-15 00:00 школы, цепочка снята, `pauseTaken {number: 1}`.
4. Продление: `seenUntil` = `until` → та же пауза, `extensions: 1`, `pauseExtended {wasLastDay}`.
5. Отказы по порядку (§ 4, 7 строк); у каждой — `offer`/`noneReason` той же причины (кроме `PAUSE_CHANGED`).
6. Предел: срок 30, взято 25, `2w` → `PAUSE_TOO_LONG {leftDays: 5}`; остаток 0 → `{leftDays: 0}` и `no_left`; продление считает идущую целиком.
7. Тишина: 10-й день, на паузе — `needsInactivityNotice`, `lapseDue` ложны. Красный: `needsInactivityNotice` — да. **Охранный:** на паузе `stalledCase`, `idleCase` ложны (§ 8, 1).
8. `startSession`, `returnSession` на паузе: `ended.by: study`, `studyResumed`, `pauseEnded.until`.
9. `drop`, `complete` на паузе: `left`, `outcome`; `pauseState`: счёт и дни из истории, `offer: none` (`not_studying`), `current` нет (К5).
10. Сброс цепочки не трогает паузы: взял → занятие → молчит 6 дн. → `noticeInactivity` → история на месте.
11. Вид: в `view()`, `viewAt()` нет `pauses`; `Object.keys` — по списку. Красный: ключ уходит через `...rest`.
12. **Охранный:** запись прежнего вида (`notices`, `mentorKeep`, `lapseWarnings`, `studySessions`) разбирается `toEqual` входу; `pauseState` — `count: 0`, остаток = срок.
13. **Охранный:** `v.omit(StudentState, ['pauses'])` разбирает запись с паузой без ключа; запись без пауз после `startSession`, `drop`, `complete` — без ключа.
14. `canPause`: сам — да; ментор, админ, чужой — нет, `rule: 'canPause'`, свой `denyMessage`.
15. UC `takePause`: `1w` — ответ, запись, события; другой поток — `NOT_FOUND`; гость — отказ входа; ментор — отказ, запись цела.
16. UC `startSession`, `returnSession`: на паузе `pauseEnded.lastDay`, без паузы поля нет.
17. UC `getStudentIdle`: `pause`; `ends` = `lastDay` ответа `takePause` на том же моменте; на паузе — от её конца; `none` — без `ends`.
18. UC `getStudentProgress`: `progress.pause` у гостя; ключи `pause` — по списку, `ends` нет. Выходы `getStudentProgress.student` и `getUserStudy` (опора — `get-user-study.uc.test.ts`) у записи с паузой — по списку допустимых ключей, `pauses` нет (security-auditor). Красный, если поле утекает.
19. ER `closeIdleTasks`: оба события → `done` / `cancelled`.

**Фикстуры чтений** (данные теста): 5 наборов `getStudentProgress` из N2 плана; `getStudentIdle` — `get-student-idle.uc.test.ts:88` (весь выход `toEqual`), литералы `git grep -l GetStudentIdleUcDef -- 'frontend/*.test.ts'` (6 файлов) и `open-school-bot-task-cards.test.ts:167`, `:202`. 4 e2e из N2 литерала не строят — зовут приложение (`mentoring.e2e.test.ts:90`): правки нет.

**Мутации** — да (логика, ветвления): `bunx dmg-core mutate --base 6163ee5cd --report work/works/2026-12-17-study-pause/mutations.md` после гейта.

## 6. Данные

По плану § 5; случаи 10, 12, 13. Ревью: `git diff ef6251943 -- platform/domain/src/stream/student/student.state.ts` — только `pauses` и VO. Живые данные и `data/` не трогаются.

## 7. Доступ

По плану § 5а; случаи 2, 11, 14, 15, 18. `NOT_FOUND` — до политики, как у `startSession`; `ends` — только в `getStudentIdle` (`canSeeIdle`).

## 8. Решено без человека

1. `stalledCase`, `idleCase` без `at`: на паузе ложны инвариантом — взятие снимает отметки, обход на паузе их не ставит. Иначе — правка 18 вызовов в зелёных тестах (`student.ar.test.ts:1425`–`:1609`, `student.state.test.ts:102`).
2. `pauseEnded`: Ar отдаёт `until`, день — UC через `lastDayBefore`; подписи `startSession(at)`, `returnSession(at)` у Ar и `SessionSwitchDcs` не меняются (38 вызовов в тестах).
3. `seenUntil` без идущей паузы — `PAUSE_CHANGED {}`; часть таких Ф2 сделает продлением.
4. Истёкшая без `ended` (закроет обход Ф2) — в чтениях «сроком в `until`»; уход и итог её не трогают.
5. Конец паузы — одно поле `ended?: { at, by }` (вариант data-keeper), а не пара `endedAt`/`endedBy` под `v.check`: несогласованной пары не бывает по форме. Имена в `plan.md` § 3 поправлены; в чтениях `last.endedAt`, `last.endedBy` — как в плане.
6. `PauseStateVo`, `PauseEndsVo` — в `study-pauses.ts` (круг импортов `student.state` ↔ `student.types`; образец `StudySessionViewVo`) → перенести — дёшево.
7. `NO_PAUSE` — во входе `testing` модуля (фикстуры UI и миров, D-70), а не литерал в каждой фикстуре → убрать — дёшево.
8. Прежнее условие простоя — `studyGoes(facts)` для `stalledCase`/`idleCase`, `idleGoes(at, facts)` — с паузой → одно имя с `at` — п. 1.

## 9. Вердикты

- **data-keeper:** согласен — схема и случаи сходятся с планом § 5 (нет умолчания, случаи 10, 12, 13, ревью diff `student.state.ts`); `v.check` пары `endedAt`/`endedBy` оставить (громкий сбой лучше тихой неправды; прецедент `student.state.ts:150`; файл при ошибке не перезаписывается — `student.json-repo.ts:16`); истёкшая пауза без `endedAt` безопасна, и правило чтения постоянное. Уточнение (а) → комната: правило «нет `endedAt`, `at ≥ until` — кончилась сроком» — к каждой паузе списка; случай — две паузы, первая истекла без `endedAt`. По желанию tech-lead — `ended?: { at, by }` вместо пары полей.
- **security-auditor:** согласен, замечание → комната: случай 11 проверяет только `view()`/`viewAt()`; нужен тест уровня UC — выходы `getUserStudy` и `getStudentProgress.student` по списку допустимых ключей (опора — `get-user-study.uc.test.ts`).
- **tech-lead UI:** согласен — пункты контракта Ф1 приняты; условие: экран передаёт `seenUntil` только при идущей паузе; форма по фазам — `plan.md` § 3 (`:222`, `:233`).
- **менеджер:** решения по спорным местам 1–8 — журнал, 2026-12-18 «Ф1 домен: решения менеджера по брифу».

## 10. Сдача

**Статус:** готово, гейт фазы — за менеджером. Сделано всё из § 4 и случаи 1–19 с замечаниями вердиктов; тесты и код — по одному, на базе `17f3406d8`, без коммита.

**Красные запуски** (команда → чем падало до кода):

| # | Случай | Команда | Падение |
|---|---|---|---|
| 1 | 1 | `bun test platform/domain/src/stream/school-day.test.ts` | `TypeError: ORAL.lastDayBefore is not a function` |
| 2 | 1 | `bun test …/student/study-pauses.test.ts` | `Cannot find module './study-pauses'` |
| 3 | 2 | `bun test …/stream/study-term.test.ts` | `Export named 'PAUSE_TERM' not found` |
| 4 | 3 | `bun test …/student/student.ar.pause.test.ts` | `ar.takePause is not a function` |
| 5 | 4 | то же | `result: 'taken'` вместо `'extended'` — продления нет |
| 6 | 5 | то же | `ожидалась ошибка STUDENT_NOT_STUDYING, получен Ok` (11 строк) |
| 7 | 6 | то же | `ожидалась ошибка STUDENT_PAUSE_TOO_LONG, получен Ok` (3) |
| 8 | 7 | то же | `needsInactivityNotice` — `true` на паузе |
| 9 | 8 | то же | `pauses` без `ended` после `startSession`/`returnSession` |
| 10 | 9 | то же | `pauses` без `ended` после `drop`/`complete` |
| 11 | 11 | то же | `'pauses' in view` — `true` (уходит через `...rest`) |
| 12 | 14 | `bun test …/student/student.policy.test.ts` | `undefined is not an object (evaluating 'canPause.evaluate')` |
| 13 | 15 | `bun test backend/stream/src/student/uc/take-pause.uc.test.ts` | `Cannot find module './take-pause.uc'` |
| 14 | 16 | `bun test …/uc/start-session.uc.test.ts …/uc/return-session.uc.test.ts` | в выходе нет `pauseEnded` (2) |
| 15 | 19 | `bun test …/er/close-idle-tasks.er.test.ts` | `closeTasks` не вызван (2), `tsc` TS2769 — событий нет в `on` |
| 16 | 17 | `bun test …/student.ar.pause.test.ts` | `pauseEnds is not a function` (3) |
| 17 | 17 | `bun test …/uc/get-student-idle.uc.test.ts` | `pause` — `undefined` (3) |
| 18 | 18 | `bun test …/uc/get-student-progress.uc.test.ts` | `progress.pause` — `undefined` (3) |

Зелёные с первого запуска — **охранные по факту**: случай 10 (`takePause` уже был), 12, 13 (схема — проверено ручной мутацией: умолчание `[]` роняет случай 12), 7б (`stalledCase`/`idleCase` на паузе), таблица `offer`/`noneReason` и «new/extend» (написаны после кода случая 9 — сам `pauseState` красный в случае 9), ключи `getStudentProgress.student` и `getUserStudy` (случай 18, вердикт security-auditor).

**Отступления от брифа** (решения с дешёвым откатом — § 8, п. 6–8):
- конец паузы — одно поле `ended?: { at, by }` (вариант data-keeper, § 8, 5); имена в `plan.md` § 3 и критериях § 4 поправлены; в чтениях — `last.endedAt`, `last.endedBy`, как в плане;
- `PauseStateVo`, `PauseEndsVo` — в `study-pauses.ts`, а не в `student.types.ts`: `student.state.ts` импортирует `student.types.ts`, а VO нужен перечень концов из `student.state.ts` — круг; образец — `StudySessionViewVo` в `study-session-log.ts`. `PauseEndedVo` — в `student.types.ts`;
- прежний `idleGoes(facts)` стал `studyGoes(facts)` (его зовут `stalledCase`, `idleCase`), новый `idleGoes(at, facts)` = он и не на паузе (`student.ar.ts`, «Служебное»);
- `StudyPauses.currentOf(list, at)` — статический: правилам простоя зона не нужна;
- `isSelf` и `canPause` — одна фабрика `ownRecord(name, denyMessage)` (`student.policy.ts`), как `isStreamMentor`;
- новое во входе `testing`: `NO_PAUSE` (`platform/domain/src/stream/testing.ts`) — общий литерал фикстур; в `contract.ts` — `TakePauseUcDef`, `PAUSE_TERM`, `PauseTermVo`, типы `PauseState`, `PauseEnds`;
- тесты паузы агрегата — отдельный файл `student.ar.pause.test.ts` (в `student.ar.test.ts` 3 233 строки).

**Проверки** (шаг, не гейт): `bun run test:w` — `platform/domain` 1658/0, `backend/stream` 694/0, `frontend/streams/logic` 682/0, `frontend/learning/logic` 284/0, `frontend/mentoring/logic` 109/0, `runners/assembly` 92/0; `bun test runners/bot/src/ui/open-school-bot-task-cards.test.ts` — 16/0, 15 снимков **без изменений** (`.snap` в `git status` нет); `bun run tslint` — 0 ошибок; `bun run lint`, `bun run arch:check`, `bun run docs:gen:check`, `bun run docs:check` — чисто. Не запускались: e2e бота и полный `bun test` — гейт фазы.

**Правки чужих тестов** (данные и ожидание контракта, поведение не трогал): `get-student-idle.uc.test.ts:88` — ожидание всего выхода + `pause`, `ends` (разрешено менеджером); `pause: NO_PAUSE` в литералах `getStudentIdle` — `student-idle-task.pcode`, `student-kept.ncode`, `lapse-warning.ncode`, `keep-term.scode`, `study-stalled-task.pcode` (`.test.ts`), `open-school-bot-task-cards.test.ts` (оба набора); `lapse-recorded.ncode.test.ts` — `offer: none` (`not_studying`); `getStudentProgress` — `learning-world.test-kit.ts` (обе ветки), `streams-students-world.test-kit.ts`, `student-reinstated.ncode.test.ts`, `outcome-due-task.pcode.test.ts` (`awaits_outcome`). `mentoring-world.test-kit.ts:292` отдаёт запись без `progress` — добавлять некуда. 4 e2e — без правки.

**Места правки по признаку** (поиск § 1 повторён после правок): `student.ar.ts` — `startSession`, `returnSession`, `resumeStudy`, `drop`, `complete` (JSDoc о паузе), `completeStep` оставлен (на паузе живого занятия нет); `student.events.ts` (`studyResumed`); `close-idle-tasks.er.ts` (оба слоя); `student.errors.ts:171` — оставлен (об «Оставить»); `student.policy.ts` — описание; `platform/domain/docs/stream.md` § 2 (абзац «Состояние учёбы — в записи»: лист на бюджете 150 строк, отдельный абзац его превышал — DOC-01), § 8 «Действия».

**Крайние случаи:** две паузы с первой истёкшей без `ended` (data-keeper, а); граница остатка 7 и 14; продление считает идущую целиком; отказ при пересечении причин (порядок); пауза без ключа у записей без пауз. Не покрыто в Ф1 по плану: продление после конца паузы и «как было» (Ф2). **Лишних тестов** нет; удалённых нет.

**Мутации** — `work/works/2026-12-17-study-pause/mutations.md`: изменённые строки против `17f3406d8` — 69, убито 56, выжило 8 (все — тексты описаний, шум: их держит снимок `docs/state`), отсеяно 5. Новые файлы не в git, `--base` их не видит — отдельно `--all` с тестами (`study-pauses.ts` — 41 мутант; `take-pause.uc.ts` — 8): по делу 3 — граница `>= 7`, `>= 14` в `endsAt` и передача `seenUntil` в UC; закрыты тестами («границы остатка», «TakePauseUc — продление»), после — `take-pause.uc.ts` 8/8 убито, границы проверены ручной мутацией. Остальные выжившие в `study-pauses.ts` — тексты описаний.

**Сомнения ревьюеру:**
1. Вывод § 5а «вид схемой не обрезается» верен для `view()`, но не для UC: выход UC разбирается своей схемой, лишние ключи отбрасываются (видно в красном запуске 14: `pauseEnded {until}` из агрегата в выход не попал). Утечка в `getStudentProgress.student` возможна, только если `pauses` уйдёт и из `v.omit`, и из `stateView`. Мутация одного `v.omit` без утечки ни одним тестом не ловится — это объявление типа. Альтернатива — тест схемы `StudentView` на ключ `pauses`; выгода мала, цена — тест-дубль.
2. `seenUntil` + «паузы нет» → `PAUSE_CHANGED {}` в Ф1; Ф2 часть этих случаев сделает продлением — бриф Ф2 должен поправить строку таблицы случая 5 («видел паузу, а её нет»).
3. В `lapse-recorded.ncode.test.ts` и `outcome-due-task.pcode.test.ts` пауза — не `NO_PAUSE`, а «взять нельзя» по статусу: правдивее, но UI этих экранов поле пока не читает.

**Хвосты:** `dmg-core gen uc` требует kebab-имя (`take-pause`), а не имя UC, и пишет заготовку с `studentRepo`, которого в `StreamDeps` нет, — переписана целиком; якорей `// gen:` в модулях open-school нет — регистрация вручную. `dmg-core mutate --base` не мутирует неотслеживаемые файлы — новые файлы фазы выпадают молча (строка «нет связанных тестов» о них тоже не пишется); кандидат в наблюдения или заявку платформе.

### После ревью

Правки по `reviews/f1-domain-review.md`, на базе `74bbe8153`, без коммита.

- **Тишина цепочки срока на паузе (п. 1).** Пустая проверка `lapseDue` в случае 7 снята. Вместо неё два теста в `student.ar.pause.test.ts` («на паузе простой молчит»). Первый: 31-й день при сроке 30, взял паузу → `needsInactivityNotice` ложно. Второй — охранный, на записи с `lapseWarnings`, собранной вручную: без паузы `lapseDue` и `needsInactivityNotice` истинны, на паузе ложны. Красный показан ручной мутацией `this.idleGoes(at, facts)` → `this.studyGoes(facts)` в `lapseDue`, `lapseOutlook`, `lapseStep` (тогда `student.ar.ts:715`, `:733`, `:1804`), после запуска файл возвращён. Команда: `bun test platform/domain/src/stream/student/student.ar.pause.test.ts` → 41 pass, 2 fail, `Expected: false, Received: true` в `student.ar.pause.test.ts:331` (31-й день) и `:347` (`lapseDue` на паузе); после вставки теста ниже это `:349` и `:365`.
- **Место VO и типов (п. 2).** Новый файл `study-pauses.types.ts` по образцу `study-outcome.types.ts`. В нём `PAUSE_NONE_REASONS`, `PauseNoneReason`, `PauseStateVo`, `PauseState`, `PauseEndsVo`, `PauseEnds`, `EndedPause`, а из `student.ar.ts` — `PauseRequest`, `PauseEnded`, `SessionStarted`, `SessionReturned`, `PauseTaken`, `PauseRefusal`. `PauseRefusal` собран через `ErrorOf<typeof StudentErrors.X>`, поэтому файл `student.ar` не импортирует и круга нет. Отступление § 10 о месте VO снято. Пути: в `contract.ts` — тот же экспорт из нового файла; в индексе модуля `export *` нового файла сохраняет прежнюю поверхность шести типов, которые раньше шли через `student.ar`. UI импортирует только из `contract`, его правка не нужна.
- **Мелочи.**
  - Блок `pauseEnded.until` → `lastDay` теперь класс `PauseEndedAnswer` (`study-pauses.ts`, экспорт индекса). Оба UC зовут `new PauseEndedAnswer(day).of(answer)`. Тест в `study-pauses.test.ts` начинался красным: нет экспорта.
  - Из `get-student-idle.uc.test.ts` убран повтор `pause` и `ends` и локальный `NO_PAUSE`. Осталась сверка с ответом `takePause`.
  - JSDoc в `testing.ts` сведён в один. JSDoc `WEEK_DAYS` теперь «Неделя паузы, дней; две недели — вдвое».
  - Новый тест агрегата: пауза истекла без `ended`, `seenUntil` равен её `until` → `PAUSE_CHANGED {}`, запись та же. Это отдельный `it`, таблицу отказов не трогал. Тест зелёный сразу: он охранный, поведение уже было. Ловит ручную мутацию «снять `at < last.until` в `StudyPauses.currentOf`»: падает на `student.ar.pause.test.ts:253`.
  - В `mutations.md` добавлены строки прогонов `--all` по `study-pauses.ts` и `take-pause.uc.ts`.
- **План.** Исправлена фраза § 5а о схеме вида: `view()` схемой не обрезается, а выход UC разбирается схемой (`use-case-from-def.ts:290`). В критерии Ф2 добавлены «видел паузу, а её нет» как продление для пауз, кончившихся сегодня сроком или занятием, и пометка, что ветку паузы в `lapseOutlook` (К6) Ф2 переписывает, а тесты тишины Ф1 остаются зелёными.

| Что защищал удалённый тест | Где покрыто |
|---|---|
| `pause` = состояние без пауз, `ends` от сегодня (`get-student-idle.uc.test.ts`, «пауз нет») | `toEqual` всего выхода, `get-student-idle.uc.test.ts:88` (те же `NOW` и значения) |
| неделя `ends` = `lastDay` ответа `takePause` | оставлено тем же тестом: «срок «неделя» — тот же последний день, что даст «Взять паузу»» |

**Проверки** (шаг, не гейт):
- `bun run test:w`: `platform/domain` 1663/0, `backend/stream` 694/0, `frontend/learning/logic` 318/0, `frontend/streams/logic` 682/0;
- `tslint` — 0 ошибок;
- `lint`, `arch:check`, `docs:gen:check`, `docs:check` — чисто.

Не запускались: `frontend/mentoring/logic`, `runners/*` — импортов там не менял; e2e и полный `bun test` — гейт.
