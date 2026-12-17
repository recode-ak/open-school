# Бриф Ф1, домен. Пауза в «Моей учёбе»

> Вход — [plan.md](../plan.md) § 3, § 4 Ф1, § 5, § 5а, § 6. Сверено на `6163ee5cd`, `dmg-core` 0.25.1. Триггеры: data-keeper, security-auditor — да; architect — нет. Режим — новое поведение; цепочка простоя без паузы сохраняется (К-15).

## 1. Границы

**Файлы** (узлы — `docs/state/open-school/stream/index.md`). `platform/domain/src/stream/`: `student/student.{state,ar,types,events,errors,policy}.ts`, новый `student/study-pauses.ts`, `student/uc/{take-pause,get-student-idle,get-student-progress,start-session,return-session}.uc.ts` (`take-pause` — новый, `bunx dmg-core gen uc`), `student/er/close-idle-tasks.er.ts`, `study-term.ts`, `school-day.ts`, `stream.module.ts`, `contract.ts`. `backend/stream/src/`: `student/uc/` — те же UC, `student/er/close-idle-tasks.er.ts`, `stream.module.ts`. Тесты — рядом; фикстуры чтений — § 5.

**Вне фазы:** закрытие паузы обходом, `pauseEnded`, `idleMs`, «встык» и «как было», `lapseAfter` — Ф2; `pauseReported`, `mentor` в выходе, менторские поля — Ф3; состав и `standing: 'paused'` — Ф5; e2e, `platform/ui`, `frontend`, `runners` (кроме фикстур) — комната UI. `takePause` — `visible: false`, `true` ставит фаза экрана (`node_modules/dmg-ui/docs/guides/layer-review.md:32`).

**Поиск по признаку** («действие сбрасывает цепочку», «дела простоя уходят»): `git grep -n -E 'сбрасыва\S* цепочк|Сбрасыва\S* цепочк|цепочк\S* (простоя )?сброш|непуст\S* цепочк|[Дд]ела простоя уходят|вернулся к учёбе' -- platform/domain backend/stream ':!*.test.ts'` → `student.ar.ts:1021`, `:1109`, `:1213`, `:1472`, `student.events.ts:187`, `close-idle-tasks.er.ts` (домен `:6`, `:14`; backend `:20`, `:27`); оставить `student.errors.ts:171`. Плюс `student.policy.ts:63`–`:77`.

**Документы:** `platform/domain/docs/stream.md` § 2 (пауза — поле записи, берёт сам, предел за поток), § 8 (занятие кончает паузу); `bun run docs:gen` — +UC, +2 события, +правило, +3 ошибки, `on` реакции, выходы 4 UC (TST-09).

## 2. Было → станет

- Простой идёт (`student.ar.ts:1454`) — + не на паузе: пауза идёт, пока последняя без `endedAt` и `at < until`.
- Действие студента — + кончает идущую паузу (`study`), `studyResumed` и при пустой цепочке; выход занятия — `pauseEnded`.
- Уход и итог — + кончают идущую паузу (`left`, `outcome`) без своего события.

## 3. Что уже есть

- Образец операции — `StudentAr.keep` (`student.ar.ts:1329`), `KeepStudentUc` (`backend/stream/src/student/uc/keep-student.uc.ts:43`–`:76`: `NOT_FOUND`, срок, `SchoolDay`, `StudentIdleFacts.of`).
- Срок строкой — `StudyTerm.days`, `KeepTermVo` (`study-term.ts:19`, `:35`); дни — `SchoolDay` (`school-day.ts:107`, `:116`, `:138`), зона тестов `Asia/Oral` (`school-day.test.ts:9`).
- Класс над списком записи — `StudySessionLog` (`student/study-session-log.ts`); пара полей под `v.check` — `StudySessionVo` (`student.state.ts:150`); правило с текстом параметром — `isStreamMentor` (`student.policy.ts:26`).
- Тесты-образцы: откат — `student.state.test.ts:116`, вид — `student.ar.test.ts:1241`. Ответ Ar проходит `SessionSwitchDcs` как есть (`session-switch.dcs.ts:52`).
- Долг с триггером Ф1 — нет.

## 4. Контракты

**Хранение.** `StudyPauseVo`: `takenAt`, `until` (начало дня школы после последнего), `extensions` (int ≥ 0), `endedAt?` и `endedBy?` (`term`|`study`|`left`|`outcome`) только вместе (`v.check`); `resumedAt?` — Ф2, `mentorToldUntil?` — Ф3. `StudentState.pauses` — `v.optional(v.array(…))` без умолчания.

**`StudyPauses`** (список + `SchoolDay`): идущая на `at`; последняя кончившаяся (истёкшая без `endedAt` — `term` в `until`); число; дни = `dayNumber(конец) − dayNumber(takenAt)` (конец — `endedAt` у кончившейся, иначе `until`), не меньше 1; остаток = срок − сумма, не меньше 0; последний день — `SchoolDay.lastDayBefore(until)` (новый: `dayOf(end − 1)`).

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

1. `StudyPauses`: дни (по сроку; вернулся на 3-й день — 3; в день взятия — 1), остаток, последний день; истёкшая без `endedAt` — не идёт, `last` — `term`. `SchoolDay.lastDayBefore`.
2. `PauseTermVo` — таблица § 4.
3. `takePause` `2w` при цепочке простоя: `until` 2026-06-15 00:00 школы, цепочка снята, `pauseTaken {number: 1}`.
4. Продление: `seenUntil` = `until` → та же пауза, `extensions: 1`, `pauseExtended {wasLastDay}`.
5. Отказы по порядку (§ 4, 7 строк); у каждой — `offer`/`noneReason` той же причины (кроме `PAUSE_CHANGED`).
6. Предел: срок 30, взято 25, `2w` → `PAUSE_TOO_LONG {leftDays: 5}`; остаток 0 → `{leftDays: 0}` и `no_left`; продление считает идущую целиком.
7. Тишина: 10-й день, на паузе — `needsInactivityNotice`, `lapseDue`, `stalledCase`, `idleCase` ложны. Красный: `needsInactivityNotice` — да.
8. `startSession`, `returnSession` на паузе: `endedBy: study`, `studyResumed`, `pauseEnded.until`.
9. `drop`, `complete` на паузе: `left`, `outcome`; `pauseState`: счёт и дни из истории, `offer: none` (`not_studying`), `current` нет (К5).
10. Сброс цепочки не трогает паузы: взял → занятие → молчит 6 дн. → `noticeInactivity` → история на месте.
11. Вид: в `view()`, `viewAt()` нет `pauses`; `Object.keys` — по списку. Красный: ключ уходит через `...rest`.
12. **Охранный:** запись прежнего вида (`notices`, `mentorKeep`, `lapseWarnings`, `studySessions`) разбирается `toEqual` входу; `pauseState` — `count: 0`, остаток = срок.
13. **Охранный:** `v.omit(StudentState, ['pauses'])` разбирает запись с паузой без ключа; запись без пауз после `startSession`, `drop`, `complete` — без ключа.
14. `canPause`: сам — да; ментор, админ, чужой — нет, `rule: 'canPause'`, свой `denyMessage`.
15. UC `takePause`: `1w` — ответ, запись, события; другой поток — `NOT_FOUND`; гость — отказ входа; ментор — отказ, запись цела.
16. UC `startSession`, `returnSession`: на паузе `pauseEnded.lastDay`, без паузы поля нет.
17. UC `getStudentIdle`: `pause`; `ends` = `lastDay` ответа `takePause` на том же моменте; на паузе — от её конца; `none` — без `ends`.
18. UC `getStudentProgress`: `progress.pause` у гостя; ключи `pause` — по списку, `ends` нет.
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
4. Истёкшая без `endedAt` (закроет обход Ф2) — в чтениях «сроком в `until`»; уход и итог её не трогают.
5. `v.check` пары `endedAt`/`endedBy`, как у занятий: порченая запись роняет разбор всего файла (`backend/stream/src/infra/student.json-repo.ts:76`) — вопрос data-keeper.

## 9. Вердикты

- **data-keeper:** согласен — схема и случаи сходятся с планом § 5 (нет умолчания, случаи 10, 12, 13, ревью diff `student.state.ts`); `v.check` пары `endedAt`/`endedBy` оставить (громкий сбой лучше тихой неправды; прецедент `student.state.ts:150`; файл при ошибке не перезаписывается — `student.json-repo.ts:16`); истёкшая пауза без `endedAt` безопасна, и правило чтения постоянное. Уточнение (а) → комната: правило «нет `endedAt`, `at ≥ until` — кончилась сроком» — к каждой паузе списка; случай — две паузы, первая истекла без `endedAt`. По желанию tech-lead — `ended?: { at, by }` вместо пары полей.
- **security-auditor:** согласен, замечание → комната: случай 11 проверяет только `view()`/`viewAt()`; нужен тест уровня UC — выходы `getUserStudy` и `getStudentProgress.student` по списку допустимых ключей (опора — `get-user-study.uc.test.ts`).
- **tech-lead UI:** согласен — пункты контракта Ф1 приняты; условие: экран передаёт `seenUntil` только при идущей паузе; форма по фазам — `plan.md` § 3 (`:222`, `:233`).
- **менеджер:** решения по спорным местам 1–8 — журнал, 2026-12-18 «Ф1 домен: решения менеджера по брифу».

## 10. Сдача
