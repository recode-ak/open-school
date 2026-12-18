# Бриф Ф2, домен. Конец паузы и счёт без пауз

> Вход — [plan.md](../plan.md) § 3, § 4 Ф2, § 5, § 5а, § 6; `reviews/f1-domain-review.md`. Сверено на `707c4f4c8`, `dmg-core` 0.25.1. Триггеры: data-keeper, security-auditor — да; architect — нет. Режим — новое поведение; цепочка без пауз сохраняется (К-15).

## 1. Границы

**Файлы** (узлы — `docs/state/open-school/stream/index.md`). `platform/domain/src/stream/`: `student/student.{state,ar,types,events}.ts`, `student/study-pauses{,.types}.ts`, `student/uc/{take-pause,get-student-idle}.uc.ts`, `student/er/open-{study-stalled,student-idle}-task.er.ts`, `student/job/inactivity-sweep.job.ts`, `stream-members.dqs.ts`, `study-term.ts`; описание `quiet` — `platform/domain/src/task/task/uc/open-tasks.uc.ts:32`. `backend/stream/src/student/`: те же UC, ER, Job. Тесты — рядом.

**Вне фазы:** `pauseReported`, менторские поля, `mentorLearnsAt` без паузы — Ф3; 3-й день, D-DEBT-57 — Ф4 (`debt/product.md:139`: триггер — вклад UI Ф2, домену правки нет); `paused`, `afterPause`, `idleFrom` — Ф5; `platform/ui`, `frontend`, `runners` — комната UI.

**Поиск по признаку** («счёт простоя»): `git grep -n -E 'без активности|от .?idleSince|Отсчёт — от|с 7-го|7 полных' -- platform/domain/src backend/stream/src platform/domain/docs ':!*.test.ts'` → `student.ar.ts:1716`, `:1728`, `student.events.ts:135`–`:168`, `get-student-idle.uc.ts:36`, `inactivity-sweep.job.ts:18`, `stream-tasks.const.ts:17`, `stream-members.dqs.ts:101`, `get-stream-members.uc.ts:46`, `stream.md:75`, `:79`; оставить — `stream-members.dqs.ts:13`, `:15` (пороги).

**Документы:** `platform/domain/docs/stream.md` § 6, `:79` — счёт без пауз, конец паузы; 149/150 строк (DOC-01) — правка внутри абзацев. `docs:gen` (TST-09).

## 2. Было → станет

- Дни, прогноз, часы состава — без пауз (`idleMs`).
- Истёкшую паузу закрывает обход и даёт дело; ментору — через 2 дня после конца.
- Продление — и в день после паузы, и в день, когда её кончило занятие.
- `lapseOutlook` на паузе молчит (`student.ar.ts:698`) → «как если бы не вернулся» (К6).

## 3. Что уже есть

- `StudyPauses`: `currentOf` `study-pauses.ts:32`, `lastEnded` `:48`, `stateAt` `:82`, `untilFor` `:126` (в новых видах уже верен).
- Обход: `noticeInactivity` `student.ar.ts:1323`, `dueNotices` `:1733`, `lapseStep` `:1762`, `validLapseWarnings` `:1689`, `inactiveDays` `:1720`; Job — `backend/stream/src/student/job/inactivity-sweep.job.ts:48`; `SchoolDay` — как `take-pause.uc.ts:68`.
- Ревью Ф1 п. 3: «until → lastDay» уже в одном месте (`PauseEndedAnswer`); Ф2 `pauseEnded?` не расширяет.

## 4. Контракты

**Хранение.** `StudyPauseVo` + `resumedAt?`. Продление кончившейся паузы снимает её `ended`.

**`StudyPauses`.** Продлеваемая на `at` — идущая, иначе последняя, если кончилась сроком сегодня (день `until` — сегодня, закрыта или нет) или занятием сегодня; есть — `offer: 'extend'`. Пауза в простое — последняя, кончившаяся сроком после `idleSince()`.

**Ar.**
- `idleMs(at)` = `at − idleSince()` − пересечения `[resumedAt ?? takenAt, ended?.at ?? until]` с `[idleSince, at]`; нет `idleSince()` — `undefined` (N3). `inactiveDays` = `floor(idleMs / DAY)`, иначе от `enrolledAt`; через него — `validLapseWarnings`, `lapseStep`.
- `takePause({ days } | { asBefore: true }, …)`: цель — продлеваемая; `seenUntil !== цель?.until` или `asBefore` не к кончившейся занятием → `PAUSE_CHANGED {lastDay?}`. Продлеваются только `ended.by: term | study` (`left`, `outcome` — никогда: `drop` → `reinstate` в тот же день). Продление: идущая или кончилась сроком — от `until`; занятием — от сегодня или прежний конец (`asBefore`), `resumedAt = at`. Предел — `days ≤ leftDays` (`asBefore` — дни до прежнего конца). Новая поверх незакрытой истёкшей закрывает её (`term` в `until`) тем же ходом (data-keeper (б)). `lapseAfter?` — `lapseOutlook` после взятия, если были действительные предупреждения (К1).
- `noticeInactivity(at, facts, day)`, одна правка: (1) истёкшая незакрытая — `ended: term` в `until`; простой идёт и пауза в нём — отметка студенту и `pauseEnded` (без `inactivityWarning`), иначе тихо; (2) отметки и цепочка — прежним правилом по `idleMs`; ментору при паузе в простое — `fullDays(конец, at) ≥ REPORT_AFTER_PAUSE_DAYS` (новая, 2); (3) `pauseEnded.quiet` — (2) дал `lapse: 'student'`, `inactivityReported.quiet` — `lapse: 'mentor'`. `needsInactivityNotice` + «истёкшая незакрыта».
- `lapseOutlook` — при `studyGoes`; `warnAt = studentAt ?? nextSweep(база + max(0, срок − idleMs))`, база — `until` идущей, иначе `at` (без пауз — прежняя формула).
- `idleState` + `mentorLearnsAt?` (на паузе или после паузы в простое, ментору не сообщено: `nextSweep(конец + 2 сут)`), `pauseInIdleUntil?` (день — UC).

**События.** `pauseEnded` «Пауза закончилась»: `studentId`, `userId`, `streamId`, `lastDay`, `quiet`. `inactivityReported` + `quiet`. Job `emits` + `pauseEnded`; `openStudyStalledTask` `on` + `pauseEnded`; реакции передают `quiet` в `openTasks`.

**Контракт к UI** (принимает tech-lead UI):
- `takePause.term` — `v.union([PauseTermVo, v.literal('asBefore')])`: ключ строки «Как было» — прямо во `term`. `seenUntil` — при `offer: 'extend'`: `current?.until ?? last.until`; при `new` — нет. Выход + `lapseAfter?: { warnAt, recordAt }`.
- `PauseStateVo`: `extend` и в день после, и после занятия сегодня; `last` + `until`. Вид: есть `current` — на паузе; иначе `last.endedBy` `term` — день после, `study` — кончилась занятием.
- `PauseEndsVo` + `asBefore?` — есть ⇔ «как было» пройдёт (кончилась занятием сегодня, прежний последний день не прошёл, срок в `leftDays`); `week`, `twoWeeks`, `left` — тем же правилом, что `takePause` для продлеваемой (идущая и день после — от `until`, кончилась занятием — от сегодня). `asBeforeLastDay` нет (§ 8, 2).
- Описания (вердикт tech-lead UI): `PauseStateVo` — при `extend` без `current` `last` — продлеваемая, `seenUntil` = `last.until`, `offer` — «продлить идущую или кончившуюся сегодня»; `PAUSE_CHANGED.lastDay` — «продлеваемой паузы»; `getStudentIdle.lapse` — «на паузе — как если бы не вернулся к концу (К6)».
- `getStudentIdle` + `mentorLearnsAt?`, `pauseInIdleLastDay?` (К4); `lapse` на паузе есть (К6); `days` — без пауз.

## 5. Случаи

По одному; Ar — домен, UC, ER, Job — `backend/stream`. Красный — «нет метода, поля, ветки».

1. `inactiveDays`: молчал 20, пауза 14 кончилась сроком, +5 дн. — 25. Красный: 39.
2. Состав: часы без пауз (красный); **охранный (N3):** без `idleSince()` — дни от зачисления, 0 часов.
3. Обход в `until`: `ended.by: term`, отметка студенту, `pauseEnded {quiet: false}` раз, без `inactivityWarning`; второй обход — нечего.
4. Истекла у ждущего итога, в неидущем потоке — закрыта, событий и отметок нет.
5. Истекла незакрытой, назавтра занятие → обход закрывает тихо.
6. Ментору после паузы — через 2 полных дня после конца: молчал до паузы 10 дн. — не в обход конца, 1 дн. — не ждёт 7-го. Красный: по 7-му.
7. Молчал 20, пауза 14, срок 30 — `lapseWarning` через 10 дн. после конца, на 9-й — нет.
8. Пауза после предупреждения: обход конца — `lapseWarning` и `pauseEnded {quiet: true}`; `lapseReported` не раньше +2 дн., `lapseDue` не раньше +4 дн.
9. Один обход: `lapseReported` и `inactivityReported` → `quiet: true`; иначе `false`.
10. ER: `pauseEnded` → дело `studyStalled` с `quiet` события; `inactivityReported {quiet: true}` → `openTasks quiet`.
11. Job: `pauseEnded.lastDay` — день школы.
12. День после (закрыта и нет), `seenUntil` = `until` → та же пауза, `extensions` +1, `ended` снят, конец от прежнего. Красный: `PAUSE_CHANGED {}` («видел паузу, а её нет»).
13. После занятия сегодня: `7d` — от сегодня, `resumedAt`; `asBefore` — прежний конец; число пауз прежнее.
14. **Охранный:** кончилась вчера (сроком; занятием — новая строка) — `PAUSE_CHANGED {}`; без `seenUntil` — новая, число 2. Продлеваемая есть, `seenUntil` нет → `PAUSE_CHANGED {lastDay}`.
15. `asBefore` при идущей, в день после, без пауз → `PAUSE_CHANGED`.
16. Новая поверх незакрытой истёкшей 3 дн. назад — та `ended: term`.
17. `idleMs` с `resumedAt`: часы от занятия до повторного взятия — простой.
18. `pauseState`: `extend` в день после и после занятия, `last.until`; назавтра — `new`. `pauseEnds` (+`asBefore`) = `lastDay` ответа `takePause`; `asBefore` нет — идущая, день после, остатка не хватает.
19. `lapseOutlook` на паузе (К6): `warnAt` — обход `until` или позже, `recordAt` +4 дн.; `mentorLearnsAt` — через 2 сут после `until` (и в день после), после сообщения ментору — нет.
20. `lapseAfter` (К1): были предупреждения — даты после конца; нет — поля нет.
21. UC `takePause`: `asBefore` проходит; мусор — прежний текст отказа (охранный); `lapseAfter` в выходе.
22. **Охранные (data-keeper):** обход записи без пауз — ключа `pauses` нет (строка `student.ar.pause.test.ts:586`); пауза без `resumedAt` — без ключа (`toEqual`); ушёл на паузе → вернулся в тот же день → новая пауза, `ended.by: left` на месте.
23. UC `getStudentProgress` (`get-student-progress.uc.test.ts:374`): нет `mentorLearnsAt`, `pauseInIdleLastDay`; ключи `pause.last` — `lastDay`, `endedAt`, `endedBy`, `until`.
24. UC `getStudentIdle`: `mentorLearnsAt`, `pauseInIdleLastDay`; ушёл записью платформы после паузы — `days`, `pauseInIdleLastDay` есть (К4).

**Не трогаются:** тесты Ф1 «на паузе простой молчит» (`student.ar.pause.test.ts:331`–`:381`). Т3 — только сигнатура `noticeInactivity` и `quiet: false`; `last` (`:442`) + `until` — контракт.

**Мутации** — да: `bunx dmg-core mutate --base 707c4f4c8 --report …/mutations.md`; новые файлы — `--all`.

## 6. Данные

По плану § 5; случаи 12, 13, 16. Ревью: `git diff ef6251943 -- …/student.state.ts` — только `pauses` и VO (+`resumedAt`). К взгляду: снятие `ended` при продлении; закрытие истёкшей обходом и взятием.

**Взгляд data-keeper:** миграции нет, откат — по § 5 плана. `resumedAt?` без умолчания (`student.state.ts:118`). Закрытие истёкшей обходом и взятием = правило чтения (`study-pauses.ts:163`). Продление снимает `ended` только при `by: term | study`; `left`/`outcome` — нет (`drop` → `reinstate` в тот же день, `student.ar.ts:837`, `:855`). Охранные: обход записи без пауз — ключа нет (`student.ar.pause.test.ts:586`); пауза без `resumedAt` — без ключа; ушёл на паузе → вернулся → новая пауза, `ended.by: left` на месте.

## 7. Доступ

По плану § 5а; случаи 15, 21, 22. `mentorLearnsAt`, `pauseInIdleLastDay`, `ends.asBefore` — только `getStudentIdle`; `last.until` в публичном — то же, что `lastDay`.

**Взгляд security-auditor:** отказ формата `v.union` — текст `PauseTermVo` без повтора введённого (прогон valibot). Тест ключей публичного прогресса (`get-student-progress.uc.test.ts:374`): нет `mentorLearnsAt`, `pauseInIdleLastDay`; ключи `pause.last` — по списку (`lastDay`, `endedAt`, `endedBy`, `until`). `pauseInIdleLastDay` закрыт в Ф2; в карточке открывается в Ф5 (`plan.md:176`). N13 — риск принят (`plan.md:474`, `:499`).

## 8. Решено без человека

1. **N13 — защиту от обмана не строим:** закрыть — новая ветка правила против решения 1 (B) и К-9а; риск — `plan.md` § 5а.
2. «Как было» — `ends.asBefore` (строки сроков — из `ends`) → `PauseStateVo.asBeforeLastDay` — дёшево.
3. `last.until` — для `seenUntil` вне идущей → поле «продлеваемая» — дёшево.
4. «Как было» — вариант поля `term`, не объединение объектов → дёшево.
5. Предел продления — `days ≤ leftDays`, как Ф1 (взял и кончил занятием в тот же день — строже на день) → пересчёт — дёшево.
6. `noticeInactivity(at, facts, day)` — для `pauseEnded.lastDay` (план § 3), 15 вызовов в тестах → `until` в событии — дёшево.
7. `quiet` у `inactivityReported` и без паузы — решение 3 плана.
8. Ревью п. 2. Пауза кончилась сроком, в тот же день было занятие, затем снова пауза. Это продление той же паузы от прежнего конца, и простой считается с повторного взятия (`resumedAt`). Признак — кончившаяся пауза не входит в нынешний простой, то есть после неё было занятие. Он заменил прежнее условие `ended.by === 'study'`, новой ветки нет. Довод — правило 5: «пауза, взятая снова после занятия, идёт с момента повторного взятия». Счёт дней не меняется: правило 5 считает от первого дня до нового конца, день занятия входит, как и у паузы, кончившейся занятием. Конец «от прежнего» в день после совпадает с «от сегодня». Контракт для UI прежний: `offer`, `ends`, `last` → переиграть — дёшево.

**Риски.** До UI Ф2 хаб после занятия на паузе даёт «Продлить», экран без `seenUntil` → `PAUSE_CHANGED`; выпуска между нет. Реакция `pauseEnded` не дошла — дело заведёт сверка (по отметке).

## 9. Вердикты

- **data-keeper:** замечание — хранение, чтение конца, обход, откат сверены; продлевать только `by: term | study` и три охранных случая (§ 6) → комната.
- **security-auditor:** согласен, замечание — `v.union`, публичное чтение, `last.until`, допуск, N13 сверены; тест ключей прогресса и «в Ф2» у `pauseInIdleLastDay` (§ 7) → комната.
- **tech-lead UI:** согласен — отступления 2–4 § 8 приняты, сведения SC-7…SC-11 покрыты; правки описаний → tech-lead домена: 1) `ends` — тем же правилом, что `takePause` для продлеваемой (идущая и день после — от `until`, кончилась занятием — от сегодня); 2) `ends.asBefore` есть ⇔ «как было» пройдёт (случай на условие); 3) описание `PauseStateVo`: при `extend` без `current` — `last` продлеваемая, `seenUntil` = `last.until`; `offer` «идущую или кончившуюся сегодня»; 4) `PAUSE_CHANGED.lastDay` — «продлеваемой паузы»; 5) `getStudentIdle.lapse` — «на паузе — как если бы не вернулся (К6)». `again` UI берёт из своего входа (`done.input`).

## 10. Сдача

**Статус:** готово, гейт фазы — за менеджером. Сделано всё из § 4 и случаи 1–24 с замечаниями вердиктов. Тесты и код — по одному, на базе `707c4f4c8`, без коммита. Новый файл тестов — `student.ar.pause-end.test.ts` (34 теста; в `student.ar.pause.test.ts` 654 строки).

**Красные запуски** (команда → чем падало до кода):

| # | Случаи | Команда | Падение |
|---|---|---|---|
| 1 | 1 | `bun test …/student/student.ar.pause-end.test.ts` | `Expected: 25, Received: 38`; `ar.idleMs is not a function` |
| 2 | 2 | `bun test platform/domain/src/stream/stream-members.dqs.test.ts` | `hoursSinceLastActivity` 240 вместо 24 |
| 3 | 3–6 | `bun test …/student.ar.pause-end.test.ts` | `StudentEvents.pauseEnded` — `undefined`; пауза без `ended` (3 теста); ментору — `inactivityReported` в обход конца при 10 дн. и ничего при 1 дн. (6 fail) |
| 4 | 10 | `bun test backend/stream/src/student/er/` | `quiet` нет во входе `openTasks` (2); `pauseEnded` в `handle` — `tsc` TS2345, события нет в `on` |
| 5 | 11 | `bun test …/job/inactivity-sweep.job.test.ts` | опубликовано `[]` вместо `pauseEnded` |
| 6 | 12–16 | `bun test …/student.ar.pause-end.test.ts` | 9 fail: `PAUSE_CHANGED` вместо продления в день после и после занятия, «как было» не продлевает, у идущей принимается, истёкшая без `ended` |
| 7 | 19, 20 | то же | 4 fail: `lapse` на паузе `undefined`, `mentorLearnsAt`, `pauseInIdleUntil` нет, `lapseAfter` нет |
| 8 | 21 | `bun test …/uc/take-pause.uc.test.ts` | `asBefore` → `INPUT_VALIDATION`; `lapseAfter` нет |
| 9 | 24 | `bun test …/uc/get-student-idle.uc.test.ts` | `mentorLearnsAt`, `pauseInIdleLastDay` — `undefined` (2) |
| 10 | 23 | `bun test …/uc/get-student-progress.uc.test.ts` | ключа `last.until` нет: схема `PauseStateVo` его срезала |

Зелёные с первого запуска. Охранные по замыслу: случай 14 (оба «вчера»), «как было» в день после, мусор в `term`, строка обхода в `:586`, новая пауза после ухода. Написаны после кода своего шага: 7–9 (код в шаге 3), 18 и «ушёл → вернули» (код в шаге 6), `ends.asBefore` через схему UC. Их защиту проверил ручными мутациями, каждая роняет тест: `quiet` → `false`; `offer` по идущей; без `last.until`; `extendable` без фильтра `left`/`outcome`; `untilFor` от `until` после занятия; `asBefore` без остатка; поле `asBefore` переименовано в схеме.

**Отступления от брифа:**
- N3 (случай 2, охранная часть): новый тест не писал — поведение уже держат `student.ar.test.ts:2445` («без шагов и activeSince — от зачисления») и `stream-members.dqs.test.ts:137` («0 часов»). Новый тест был бы дублем.
- Охранный тест «пауза без `resumedAt` — без ключа» держат `toEqual` продления: в день после — `student.ar.pause-end.test.ts`, у идущей паузы — `student.ar.pause.test.ts:90`.
- `DueNotices` получил поле `pending` вместо статического помощника — его запрещает DOM-19.
- Порядок событий обхода: сначала `pauseEnded`, затем `inactivityWarning`, `inactivityReported`, предупреждения о записи.
- Описания сверх § 1, найдены поиском по признаку: `stream-tasks.const.ts:15`, `:17`, `get-stream-members.uc.ts:46`; `platform/domain/docs/task.md` — тот же смысл `quiet`, что у `openTasks`.

**Проверки** (шаг, не гейт):
- `bun run test:w`: `platform/domain` 1698/0, `backend/stream` 705/0, `frontend/learning/logic` 321/0, `frontend/streams/logic` 682/0, `frontend/mentoring/logic` 109/0, `runners/assembly` 92/0.
- `open-school-bot-task-cards.test.ts` — 31/0, снимки без изменений.
- e2e `study-pause`, `streams-inactivity`, `streams-lapse`, `tasks` — 37/0.
- `tslint`, `lint`, `arch:check`, `docs:gen:check`, `docs:check` — чисто; `docs:gen` записал 9 файлов `docs/state`.
- Не запускал полный `bun test` — это гейт.

**Правки чужих тестов** (ожидание контракта, поведение не трогал):
- `student.ar.test.ts`: сигнатура `noticeInactivity(…, ORAL)` в 14 вызовах, `quiet: false` в двух ожиданиях `inactivityReported`;
- `student.ar.pause.test.ts:442` — `last` + `until`;
- `open-student-idle-task.er.test.ts` — конверт + `quiet`.

**Места правки по признаку** (поиск из § 1 повторён после правок): остались `stream-members.dqs.ts:13`, `:15` — это пороги часов, не счёт. Описание `inactivityWarning` «5 полных дней» не трогал — порог меняет Ф4.

**Мутации** — `mutations.md`, две строки:
- `--base 707c4f4c8`: 121 мутант, 77 убито, 18 выжило — все в `study-pauses.ts`. Прогон взял только `study-pauses.test.ts`.
- Повтор с `--tests` трёх файлов паузы: 41 мутант, 37 убито, 4 выжило. Из них 2 эквивалентны, 2 по делу: граница `inIdleOf` (занятие ровно в конец паузы) и «как было» ровно в остаток. Обе закрыты тестами.
- Определения ER, Job, UC и событий — «нет связанных тестов»: там только тексты.

**Крайние случаи:** закрыта обходом и нет; ждущий итога и поток не идёт; занятие на следующий день и ровно в конец; молчал 10 и 1 дн.; срок дошёл до конца паузы; «как было» при идущей, в день после, без пауз, ровно в остаток и больше остатка; кончилась вчера сроком и занятием; уход и возврат в тот же день. **Лишних тестов нет.** Удалённых нет.

**Сомнения ревьюеру:**
1. Запись без `idleSince()` (нет шагов и `activeSince`) с паузой. Её пауза не «в простое»: обход закроет паузу тихо и даст `inactivityWarning` по дням от зачисления, а не `pauseEnded`. Это видно в тесте Job: пришлось добавить шаг. Так велит N3, вычет пауз — только в `idleMs`. Живых учащихся без `activeSince` после запуска быть не должно. Альтернатива — считать от `enrolledAt` и в `inIdleOf`; цена — второе запасное значение.
2. `inactivityReported.quiet` бывает и без паузы: повтор в срок «Оставить» совпал с `lapseReported` (решение 3 плана).
3. Продление снимает `ended` — история «кончилась сроком или занятием» у этой паузы теряется. Так по правилу 5 и вердикту data-keeper.

**Хвосты:**
- `mutate --base` не берёт новый, не отслеживаемый git файл тестов. Связанные тесты он ищет по имени: для `study-pauses.ts` взял только `study-pauses.test.ts`. Повтор нужен с `--tests` — дополняет хвост Ф1 о `--base`.
- `StudentState` в фикстуре прикладного слоя (`studentState`) по умолчанию без шагов, то есть без `idleSince()`: тест паузы на ней молча идёт по пути N3.

### После ревью

Правки по `reviews/f2-domain-review.md` на базе `ce374b3a9`, без коммита.

- **П. 1.** В `it.each` «ждёт итога / поток не идёт» (`student.ar.pause-end.test.ts:112`) добавлен обход `pause.until + 2 * DAY` → `[]`. Красный запуск — ручная мутация `idle &&` → `true &&` в `mentorDue` (`student.ar.ts`): `bun test …/student.ar.pause-end.test.ts` — 32 pass, 2 fail, обе строки `it.each` получили `inactivityReported`. Файл возвращён, `git diff` пуст.
- **П. 2 (tech-lead)** — § 8, п. 8. В `takePause` `resumedAt` теперь ставится, когда продлеваемая пауза не идёт и не входит в нынешний простой. Новый тест: кончилась сроком → занятие → снова пауза — та же пауза, `resumedAt`, `idleMs` считает часы от занятия до повторного взятия. Красный: `resumedAt` нет (34 pass, 1 fail). Проверка нового условия ручной мутацией: без `!== pauseInIdle` падают 2 теста продления в день после.
- **Мелочи.**
  - Ссылка в сдаче поправлена: `:2433` → `:2445`.
  - `daysOf` считает конец через `StudyPauses.endOf`.
  - `pauseInIdle` в `idleState` вычисляется один раз.
  - Переразбиты JSDoc `open-study-stalled-task.er.ts` и `open-tasks.uc.ts`.
- **Сомнение ревью 2 (К-15, `quiet` без паузы)** — строка исключения в spec или журнал; это tech-lead и менеджер, код не правится.
- **Проверки.** `test:w`: `platform/domain` 1699/0, `backend/stream` 705/0, `frontend/learning/logic` 343/0, `frontend/streams/logic` 685/0. `tsc`, `biome check` по затронутым каталогам, `docs:gen:check` — чисто.
- Мутации не повторял: правки — одно условие (проверено ручной мутацией) и перестановки без смены логики.
