# Бриф Ф3, домен. Ментор и пауза

> Вход — [plan.md](../plan.md) § 3, § 4 Ф3, § 5, § 5а, § 6; spec правило 11, SC-6. Сверено на `088ca21e8`, `dmg-core` 0.25.1. Триггеры: data-keeper (поле паузы), security-auditor (событие для ментора) — да; architect — нет. Режим — новое поведение; цепочка без паузы сохраняется (К-15).

## 1. Границы

**Файлы** (узлы — `docs/state/open-school/stream/index.md`): `platform/domain/src/stream/student/` — `student.{state,ar,types,events,errors}.ts`, `study-pauses{,.types}.ts`, `uc/{take-pause,keep-student,get-student-idle}.uc.ts`; `backend/stream/src/student/uc/` — те же UC. Тесты рядом; новый — `student.ar.pause-mentor.test.ts`.

**Вне фазы:** уведомление `pauseReported`, его получатели и тексты, строка ментора на экране срока, `keepTerm` — комната UI; подписи «Оставить» — Ф6; 3-й день — Ф4.

**Поиск по признаку:** `git grep -n -E 'IDLE_RESUMED|снова занимается|mentorLearnsAt|узнает ментор' -- platform/domain/src backend/stream/src platform/domain/docs ':!*.test.ts'` → `student.ar.ts:751`, `:1540`, `student.types.ts:421`, `get-student-idle.uc.ts:16`, `:23`, `:90`, `keep-student.uc.ts:20`, `stream.md:77`.

**Документы:** `platform/domain/docs/stream.md` § 6 (`:75`, `:77`) — сообщение ментору о паузе, `ON_PAUSE`; 149 строк (DOC-01) — внутри абзацев. `docs:gen` (TST-09).

## 2. Было → станет

- Ментору о паузе — ничего, взятие паузы закрывает его дело → `pauseReported` по правилу 11; выход `takePause` + `mentor`.
- `keepStudent` на паузе — `IDLE_RESUMED` (взятие сняло отметку, `student.ar.ts:1557`) → `ON_PAUSE {lastDay}`.
- `getStudentIdle.mentorLearnsAt` — только на паузе и после неё → и без паузы; + `mentorFromLastDay`, `mentorToldLastDay`.

## 3. Что уже есть

- `StudyPauses.inIdleOf` `study-pauses.ts:62`, `extendable` `:108`, `numberOf` `:146`, `lastDay` `:246`; `SchoolDay.dayOf` `school-day.ts:107`.
- Ar: `takePause` `student.ar.ts:1458` (цель, `change` с событием — образец), `idleState` `:755`, порог ментору в обходе `dueNotices` `:1841` (7-й день или 2 дня после паузы простоя — то же правило), `idleCase` `:739`, `validLapseWarnings` `:1772`, `lapseOutlook` `:703`, `nextSweep` `:1786`.
- Тесты-образцы: `student.ar.pause-end.test.ts` (`silentThenPause`, `ORAL`); ключи публичного прогресса — `get-student-progress.uc.test.ts:376`.
- Долг по узлам — нет (`git grep -n -E 'keepStudent|takePause|getStudentIdle' -- docs/roadmap/debt` — пусто).

## 4. Контракты

**Хранение.** `StudyPauseVo` + `mentorToldUntil?` — конец, сообщённый ментору; без умолчания.

**Ar.**
- `mentorDueAt(at, facts, without?)` (приватный) — день дела ментору без паузы `without`: ментору сообщено — момент отметки (прошёл); есть пауза простоя кроме `without` (`inIdleOf` списка без неё) — `nextSweep(её конец + 2 сут)`; иначе `nextSweep((idleSince() ?? enrolledAt) + 7 сут)`, как обход.
- `takePause`: до `change` — `due` (`without` — цель), прошлая пауза простоя, `idleNoticedAt` (отметка ментора, если `idleCase`), `recordWasAt` (`lapseOutlook.recordAt`, если действительно `mentorAt`). Сообщено (`mentorToldUntil`) — `moved`, если конец сдвинулся; не сообщено — `first`, если `until > due`; иначе — ничего. Тем же `change` после `pauseTaken`/`pauseExtended` — `pauseReported`, `mentorToldUntil = until`. Выход + `mentor: 'none'|'first'|'moved'`.
- `idleState.mentorLearnsAt`: ментору сообщено или учёба не идёт — нет; идёт пауза — `nextSweep(until + 2 сут)`; иначе `mentorDueAt(at, facts)`.
- `pauseMentor(at, facts, day)` → `{ mentorFromLastDay, mentorToldLastDay? }`, нет — когда нет `pauseEnds`: `dayOf(max(mentorDueAt(…, extendable), at))`; `toldLastDay` — `mentorToldUntil` продлеваемой.
- `keep(until, facts, day, at)`: после `AWAITS_OUTCOME`, до `IDLE_RESUMED` — пауза идёт → `ON_PAUSE {lastDay}`.

**Событие `pauseReported`** «Ментору сообщено: студент на паузе»: `studentId`, `userId`, `streamId`, `lastDay`, `told` (`first`/`moved`), `toldLastDay?` (есть при `moved`), `number`, `extensions`, `previousLastDay?` (пауза простоя кроме этой), `idleNoticedAt?`, `recordWasAt?`. `takePause.emits` +1; потребитель — UI (MAN-06 не задет: событие опубликовано).

**Ошибка `ON_PAUSE`** (conflict, payload `lastDay`); `keepStudent.errors` +1.

**`getStudentIdle`** + `mentorFromLastDay?`, `mentorToldLastDay?`; описание `mentorLearnsAt` (`get-student-idle.uc.ts:90`) — и без паузы: «обход 7-го дня или через 2 полных дня после конца паузы; нет — ментору сообщено или учёба не идёт».

**К UI — отступления от формы плана** (принимает tech-lead UI):
1. `recordWasAt`, `idleNoticedAt` — моменты, как `lapse.recordAt`.
2. `idleNoticedAt` — только если дело «не занимается» ждало; после «Оставить» дела нет — поля нет.
3. `moved` — любой сдвиг сообщённого конца: и раньше (после занятия — «изменена»), и ниже порога.
4. `previousLastDay` — при любом `told`; при `moved` вид «было → стало».
5. `mentorFromLastDay` не раньше сегодня: ментору уже сообщено — сегодня.
6. `mentorLearnsAt` и без паузы (7-й день); читатель один — вид конца паузы (`study-stalled-task.pcode.ts:187`).
8. `mentorFromLastDay?`, `mentorToldLastDay?` необязательны: нет при `offer: none` (вердикт tech-lead UI — принято).
9. Уже отдаёт Ф2: `pauseInIdleLastDay` при любом статусе (К4 — «не считая паузы» в `lapseReported`, `lapseRecorded`), `lapse` и `mentorLearnsAt` на паузе (К6), `pause.count`, `days`, `termDays`, `studentNoticedAt`.

## 5. Случаи

По одному; Ar — домен, UC — `backend/stream`. Красный «нет `mentor`» — в выходе нет поля.

1. Последний день — за день до дня дела: нет события, `mentor: 'none'`, пауза без `mentorToldUntil` (`toEqual`). Красный: нет `mentor`.
2. Последний день — день дела: `[pauseTaken, pauseReported]`, payload `toEqual` (`first`, `number` 1, `extensions` 0, `streamId` записи), `mentorToldUntil = until`. Красный: события нет.
3. Продление ниже порога — нет; продление до порога — `first`, `extensions` 1, без `toldLastDay`. Красный: нет `mentor` / события.
4. Продление после сообщения — `moved`, `toldLastDay`; ещё раз — `extensions` 2.
5. После занятия: «как было» — нет; от сегодня раньше сообщённого — `moved`, ниже порога тоже.
6. Новая пауза в том же простое: числа, где 7-й день и «конец прошлой + 2 дня» расходятся; последний день до порога — нет, в день порога — `first`, `previousLastDay`. Красный: порог по 7-му дню.
7. Дело ментору ждёт: пауза на день — `first`, `idleNoticedAt`; «Оставить» действует — `first` без поля.
8. Предупреждение ментору о записи — `recordWasAt` = `lapseOutlook.recordAt` до взятия; только студенту — поля нет.
9. Без `idleSince()` (N3) — день дела от зачисления, как обход. Красный: события нет.
10. `pauseMentor` — то же правило: пауза по `mentorFromLastDay` — `first`, на день раньше — `none`; ментору сообщено — сегодня; на паузе с сообщением — `toldLastDay`; `offer: none` — `undefined`. Красный: метода нет.
11. `mentorLearnsAt` без паузы — обход 7-го дня; ментору сообщено — нет. Красный: нет поля.
12. `keep` на паузе — `ON_PAUSE {lastDay}`; ждёт итога на паузе — `AWAITS_OUTCOME`; пауза истекла — не `ON_PAUSE`. Красный: `IDLE_RESUMED`.
13. UC `takePause`: `mentor` в выходе, `pauseReported` опубликовано. Красный: схема выхода срезает `mentor`.
14. UC `keepStudent` на паузе — `ON_PAUSE {lastDay}` днём школы. Красный: `IDLE_RESUMED`.
15. UC `getStudentIdle`: `mentorFromLastDay`, `mentorToldLastDay`. Красный: полей нет.
16. **Охранный:** UC `getStudentProgress` — нет `mentorFromLastDay`, `mentorToldLastDay` (список `:376`); `Object.keys(progress.pause.current)` — списком, как у `last` (`:394`).
17. **Охранный (схема, блок К-16 `student.state.test.ts:206`):** пауза без `mentorToldUntil` после `StudentState` равна входу (`toEqual`), с полем — на месте.

**Не трогаются:** тесты Ф1–Ф2 паузы и Т3 — кроме ожиданий выхода `takePause` (+`mentor`) и вызовов `keep` (+`day`, 6 в `student.ar.test.ts`).

**Мутации** — да (правило порога): `bunx dmg-core mutate --base 088ca21e8 --report work/works/2026-12-17-study-pause/mutations.md --tests <файлы тестов фазы>`; новый файл вне git — `--all`.

**Критерии:** `bunx dmg-core show open-school/stream/takePause` — `emits` с `pauseReported`; `bunx dmg-core show open-school/stream/keepStudent` — `STUDENT_ON_PAUSE`; `bun run check`, `bunx dmg-core docs --check`.

## 6. Данные

По плану § 5. Новое поле `mentorToldUntil?` без умолчания; откат — уходит с `pauses`. Миграции нет: выпуск один (`plan.md:13`) — версии без поля с паузами не бывает. Ревью: `git diff ef6251943 -- …/student.state.ts` — только `pauses` и VO (+`resumedAt`, `mentorToldUntil`); `v.optional(F.timestamp(…))` без второго аргумента. Охранное — случаи 1 и 17.

## 7. Доступ

По плану § 5а. Payload — факты, без текстов (D-63). Домен держит: `streamId` события — поток записи (случай 2); чтения получателя — `canSeeIdle` (ментор чужого потока — отказ, `student.policy.test.ts:138`); менторские поля только в `getStudentIdle` (случай 16). **Критерий UI-брифа:** получатели `ListStreamMentorsUcDef` по `streamId` — ментор потока получает, ментор другого потока и сам студент — нет. `ON_PAUSE {lastDay}` видит только ментор (`canKeep`) — то же, что `getStudentIdle`.

## 8. Решено без человека

1. «Сообщённый конец сдвинулся» — любой сдвиг, и ниже порога → `moved` (SC-6: «изменена»; правило голоса 8: у ментора неверная дата) → только выше порога — дёшево.
2. `keep` + `day` → `lastDay` в агрегате, как `PAUSE_CHANGED`; Ф6 переносит туда «срок → момент» → `until` в ошибке — дёшево.
3. `mentorLearnsAt` без паузы — то же правило, что порог (`mentorDueAt`) → убрать ветку — дёшево.
4. `idleNoticedAt` — при ждущем деле, а не при любой отметке → дёшево.

**Риски.** Уведомление читает `getStudentIdle` при доставке: студент успел позаниматься — `mentorLearnsAt` уже от занятия (UI — по `pause.current`). Срок потока < 5 дн. (только в хранении): предупреждение ментору о записи без дела — короткая пауза не сообщается, `recordWasAt` теряется.

**Вопросы.** Менеджеру: `mentor` обязателен — 7 ответов `TakePauseUcDef` в `frontend/learning/logic/src/take-pause/pause-term.scode.test.ts` (`:85`…) не собираются (`read-stub.ts:55` типизирует выход); правит комната домена (+`mentor: 'none'`, как N2 Ф1)?

## 9. Вердикты

**Менеджер:** вопрос § 8 — да, 7 ответов `TakePauseUcDef` правит комната домена (+`mentor: 'none'`, правка данных теста, N2 Ф1; tech-lead UI согласен); § 8 п. 1 (`moved` при любом сдвиге) — принято.

- **data-keeper:** замечание — хранение безопасно (`pauses` на проде нет, выпуск один — промежуточной версии без `mentorToldUntil` не бывает; откат на `v0.28.0` срезает `pauses` целиком, `student.state.test.ts:236`; правки паузы на месте сохраняют поле). → tech-lead домена: (1) охранный случай схемы в блоке К-16 `student.state.test.ts:206` — пауза без `mentorToldUntil` после `StudentState` равна входу (`toEqual`), с полем — на месте (умолчание valibot случай 1 не ловит: оно только при `v.parse` в `rows()`); в критерий ревью § 6 — `v.optional(F.timestamp(…))` без второго аргумента; (2) в § 6 — основание «выпуск один (`plan.md:13`)». → менеджеру (Ф7): колонка «ментору сообщено» в режиме «откат» `pause-preview`.
- **security-auditor:** замечание — payload, `ON_PAUSE` (политика раньше `execute`), менторские поля (`canSeeIdle`) лишнего не раскрывают; `streamId` события — поток записи. → tech-lead домена: случай 16 — + `Object.keys(progress.pause.current)` списком, как у `last` (`get-student-progress.uc.test.ts:394-399`; `current` сейчас `toMatchObject`, `:368-372`). → менеджеру: критерий получателей — в бриф UI.
- **tech-lead UI:** замечание — данных UI хватает; отступления «К UI» 1–7 приняты. → tech-lead домена: в «К UI» п. 8 — `mentorFromLastDay?` необязательно (нет при `offer: none`), принято; описание `mentorLearnsAt` (`get-student-idle.uc.ts:90`) — и без паузы; `toldLastDay` — «есть при `moved`». → менеджеру (бриф UI): строки «придёт дело», «запишем» — только при удачном чтении и `pause.current?.lastDay === payload.lastDay`, тест кода; получатели — тест UI (`NotificationRecipients`, образец `group-join-approved.ncode.test.ts:67-88`).

## 10. Сдача

**Статус:** готово, гейт фазы — за менеджером. Сделано всё из § 4 и случаи 1–17 с замечаниями вердиктов. Тесты и код — по одному, на базе `088ca21e8`, без коммита. Новый файл — `student.ar.pause-mentor.test.ts` (24 теста; после ревью — 27).

**Красные запуски** (`bun test <файл>` → чем падало до кода):

| Случаи | Файл | Падение |
|---|---|---|
| 1, 2 | `…/student.ar.pause-mentor.test.ts` | 2 fail: в выходе нет `mentor` |
| 4 | то же | `Expected "moved", Received "first"` |
| 6 | то же | нет `previousLastDay` |
| 7, 8 | то же | 2 fail: нет `idleNoticedAt`, `recordWasAt` |
| 10 | то же | 4 fail: `pauseMentor is not a function` |
| 11 | то же | `mentorLearnsAt` — `undefined` |
| 12 | то же | `получена STUDENT_IDLE_RESUMED` |
| 15 | `backend/…/get-student-idle.uc.test.ts` | полей нет |

Зелёные с первого запуска, защита проверена ручной мутацией (каждая правка возвращена):
- 3 и 9 — порог от зачисления и правило продления уже были в коде шага 1. Мутация `?? enrolledAt` → `?? at`: 1 fail.
- 5 — правило сдвига из шага 4. Мутация «сдвиг только выше порога»: 1 fail.
- 6, ветка порога от прошлой паузы, тоже из шага 1. Мутация «без ветки»: 1 fail.
- 13 — Def изменён на шаге 2 (описание раньше кода), поэтому прежние тесты UC стали тестами контракта. Мутации: `emits` без `pauseReported` → `SERVER_INTERNAL`, 2 fail; выход без `mentor` → 3 fail.
- 14 — тест написан после кода Ar. Красный — снятая ветка `ON_PAUSE` → `IDLE_RESUMED`.
- 16, охранный. Мутация «сырой `current` в чтении»: 3 fail.
- 17, охранный. Мутации: умолчание `0` — 1 fail; поля нет в схеме — 1 fail.

Свои ошибки в данных теста поправлены до кода: случай 3 — 4 → 5 дн.; случай 10 — ожидание `06-04` → `CASE_DAY`.

**Отступления от брифа:**
- Фикстуры UI (`pause-term.scode.test.ts`) не правил. `tsc` их и без `mentor` собирает: `StubUcPort.answer` не типизирован (`node_modules/dmg-ui/packages/core/testing/ui-runtime.fixture.ts:68`). Вопрос § 8 стоял на неверной посылке; `bun run tslint` — 0 ошибок, `bun test frontend/learning/logic/src/take-pause/` — 34/0.
- `mentorLearnsAt` на паузе — от `until` идущей паузы. После паузы и без неё — `mentorDueAt(at)` (`student.ar.ts:768`). Для паузы простоя `pauseInIdleBefore(at, undefined)` (`:1990`) = `pauseInIdle(at)` (`:1942`) — тот же результат, что в Ф2.

**Правки чужих тестов** (ожидание контракта, поведение не трогал):
- `student.ar.pause.test.ts:71`, `:99`; `student.ar.pause-end.test.ts:231`, `:322`, `:433`. Добавлены `mentor`, `mentorToldUntil`, `pauseReported`. Паузы фикстур не были сообщены — теперь `first`.
- `student.ar.pause-end.test.ts`: «без пауз — ни даты ментора» → «паузы простоя нет». Контракт изменился, новое поведение держит случай 11.
- `student.ar.test.ts`: `idleState` + `mentorLearnsAt`; 6 вызовов `keep` + `ORAL`.
- `take-pause.uc.test.ts`: 3 теста + `mentor` (и `pauseReported`).
- `get-student-idle.uc.test.ts:69`: + `mentorFromLastDay`.
- `get-student-progress.uc.test.ts`: в данных паузы + `mentorToldUntil`, чтобы охрана ключей была содержательной.

**Проверки** (шаг, не гейт):
- `test:w`: `platform/domain` 1725/0, `backend/stream` 707/0, `frontend/learning/logic` 344/0, `frontend/streams/logic` 685/0;
- снимки бота (карточки дел, превью) — 559/0, 497 снимков без изменений;
- e2e `study-pause`, `streams-inactivity`, `streams-lapse`, `tasks` — 38/0;
- `tslint`, `biome` по `platform/domain/src/stream`, `backend/stream/src/student`, `arch:check`, `docs:check`, `docs:gen:check`, `docs:links` — чисто;
- `docs:gen` записал 8 файлов `docs/state`;
- полный `bun test` — гейт, не запускал.

**Критерии:**
- `bunx dmg-core show open-school/stream/takePause` — `emits` 3, есть `pauseReported`;
- `bunx dmg-core show open-school/stream/keepStudent` — `STUDENT_ON_PAUSE`;
- `git diff ef6251943 -- …/student.state.ts` — только `pauses` и VO, `mentorToldUntil` — `v.optional` без умолчания.

**Места правки по признаку** (поиск § 1 повторён): все найденные места обновлены. `IDLE_RESUMED` и его текст оставлены — отказ прежний.

**Мутации** — `mutations.md`, две строки:
- `student.ar.ts` с `--tests` четырёх файлов Ar, в том числе нового: 31 / 29 / 0 выживших / 2 отсеяно;
- UC `getStudentIdle`, `keepStudent`: 1 / 1 / 0.
- Новых исходных файлов нет — `--all` не понадобился.
- Def и описания — только тексты. `ON_PAUSE` в `errors` UC не держит ни один тест (рантайм не проверяет), держит снимок состояния `docs/state/open-school/stream/keepStudent.md`.

**Крайние случаи:** граница дня дела (день до и сам день); продление ниже и до порога; сдвиг позже, раньше и ниже порога; «как было»; новая пауза в том же простое (по обе стороны порога); дело ждёт или «Оставить» действует; предупреждение ментору или только студенту; без `idleSince()`; ментору уже сообщено (с сегодня); `offer: none`; `keep` при ждущем итоге и после конца паузы. **Лишних тестов нет.** Удалённых нет: проверка `mentorLearnsAt` в переименованном тесте заменена случаем 11.

**Сомнения ревьюеру:**
1. `recordWasAt` считается от `lapseOutlook` до взятия — так он совпадает с датой, которую ментор видел в деле. Если бы ментора предупредили о записи без дела «не занимается» (срок потока < 5 дн., бывает только в хранении), а пауза оказалась короткой, факт теряется (§ 8, «Риски»).
2. `number` в `pauseReported` — место паузы в списке черновика (`student.ar.ts:1575`), а не `numberOf` цели: у новой паузы цели нет.

**Хвосты:**
- Посылка вопроса § 8 («фикстуры UI не соберутся») — из `read-stub.ts`, а `RuntimeKit.ucs` — другой, нетипизированный стаб. Утверждение о типизации стоило проверить прогоном `tsc`, а не чтением.
- Отсутствие UC-ошибки в `errors` не ловит ни рантайм, ни тест — только снимок состояния.

### После ревью

Правки по `reviews/f3-domain-review.md` на базе `b4a813cfb`, без коммита.

- **П. 1.** В `student.ar.pause-mentor.test.ts` добавлен блок «день после паузы, о которой ментору не сообщали». Пауза 3–4.06 кончилась сроком, 5.06 — продление: по 8.06 — `none`, по 9.06 — `first` без `previousLastDay`; `pauseMentor(5.06)` — `CASE_DAY`. Красный — ручная мутация `mentorDueAt(at, target)` → `mentorDueAt(at)`, каждое место отдельно:
  - `mentorTold` (`student.ar.ts:1963`) — 1 fail («по 2026-06-08: none»);
  - `pauseMentor` (`:1457`) — 1 fail («экран срока»).
  Файл возвращён, `git diff` кода пуст.
- **Заметка 2 (tech-lead): ветку «ментору сообщено» в `mentorDueAt` (`:1974`) оставляю.** Мутация эквивалентна (отметка не раньше обоих порогов), но ветка держит смысл правила 11 «дело уже было — день прошёл» и не зависит от совпадения порогов обхода.
- **Мелочь (п. 3)** — `файл:строка` у отступления п. 2 и сомнения 2.
- **Проверки:** `bun test platform/domain/src/stream/student/ backend/stream/src/student/` — 783/0; `biome` нового теста — чисто. Мутации не повторял: правка — только тест, его защита проверена ручной мутацией.

