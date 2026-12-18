# Бриф Ф3, UI. Ментор и пауза

> Вход — [plan.md](../plan.md) § 3, § 4 Ф3 «UI», § 5а; домен — [f3-domain.md](./f3-domain.md) § 4, § 9; тексты — spec SC-1, SC-6, SC-7, SC-10, SC-11. Сверено на `0ea0571c3`, `dmg-ui` 0.46.0. Режим — новое поведение; без паузы — сохраняется (К-15).

## 1. Границы

**Узлы:** `openSchoolUi/streams/pauseReported` (новый), `openSchoolUi/streams/{lapseReported,lapseRecorded,keepTerm,studentIdleTask}`, `openSchoolUi/learning/pauseTerm`, `openSchoolUi/tasks/newCase`. Снимки `runners/bot/src/ui/`, e2e `study-pause`.

**Новые файлы:** `platform/ui/src/streams/shared/pause-reported.notification.ts`, `frontend/streams/{logic,chat}/src/shared/pause-reported.{ncode,view}.ts` (регистрация — как у `lapseReported`), `frontend/app/src/pauses-in-stream.ts`.

**Вне фазы:** совет «Если студенту сейчас не до учёбы…», «⏰ Напомнить позже» — Ф6; «⏸ Пауза» в деле — Ф4; карточка, «Мой прогресс» — Ф5.

**Поиск по признаку:** `git grep -n "Ментор получит сообщение" -- platform/ui/src frontend` — пусто; `git grep -n -E "дн\.; студенту|дн\., предупреждения были" -- frontend/streams/chat` → `lapse-reported.view.ts:14`, `lapse-recorded.view.ts:15`.

## 2. Было → станет

Ментору о паузе — ничего → `pauseReported` (SC-6); строка ментора — на экране срока и в итоге (SC-1, SC-7); строки паузы в деле (SC-10); `keepTerm` на паузе — «на паузе по …»; «не считая паузы» ментору (SC-11).

## 3. Что уже есть

- Уведомление ментору — `lapseReported`; зона школы в коде уведомления — `StreamTopicWelcomeNotificationCode(facts.schoolTimeZone)` (`streams-codes.ts:189`): у контекста уведомления зоны нет.
- «Не считая паузы» — `PauseExcept` (`frontend/streams/chat/src/shared/pause-except.ts`), `PauseLastDay` (`lapse-data.ts`); образец чтения — `student-lapsed.ncode.ts`.
- Выходы итога — `pause-term.scode.ts:269`; состояния «Оставить» — `idle-data.ts:34`, `keep-term.scode.ts:88`.
- Тест получателей — `group-join-approved.ncode.test.ts:67-88`.

## 4. Контракты

**`pauseReported`** — «Студент на паузе», событие `StudentEvents.pauseReported`, получатели `ListStreamMentorsUcDef` (`streamId`, `mentorId`), `reads` — `GetUsersByIdsUcDef`, `GetStreamUcDef`, `GetStudentIdleUcDef`; ссылка «👤 Профиль» (`userId`). `data`: `studentName?`, `streamTitle?`, `kind` (`paused`/`again`/`extended`/`changed`), `lastDay`, `wasDay?`, `advice: boolean`, `caseDay?`, `idleClosed?: true`, `record?: { wasDay, day? }`, `pauses?: { count, days, term }`; дни — `ГГГГ-ММ-ДД`.

Код (конструктор — зона школы): `kind` — `moved`: `lastDay` позже `toldLastDay` — `extended`, раньше — `changed`, `wasDay = toldLastDay`; `first` с `previousLastDay` — `again`, `wasDay = previousLastDay`; иначе `paused`. `advice` — `number ≥ 2 || extensions ≥ 2`. **Свежее чтение** — `getStudentIdle` удачно и `pause.current?.lastDay === payload.lastDay`; только при нём `caseDay` (`mentorLearnsAt`), `record.day` (`lapse.recordAt`), `pauses` (при `moved` или `number ≥ 2`; `count`, `days`, `termDays`). `idleClosed` — по `idleNoticedAt`; `record.wasDay` — по `recordWasAt`. Моменты → день по зоне школы. Имя/поток не прочитались — поля нет (вид: «Студент», без названия).

Вид — SC-6 слово в слово: первая строка по `kind`; «Решать ничего не нужно.» или совет + «Если после паузы…, {caseDay} придёт дело.»; затем «Дело «не занимается» закрыто…» → запись «было → стало» (SC-4 шаг 3 «ui»; без `record.day` — без «запишем …») → строка пауз. Тексты — константы рядом с Def; день в конце фразы — `sentenceEnd`, внутри — `shortDay`.

**Кирпич `PausesInStream.line({ count, days, termDays })`** (`fe-app`) — «⏸ Паузы в потоке: N, всего M дн. из S»; одно место текста для `streams` и Ф5.

**`PauseExcept.inner(day)`** — та же приставка без точки конца фразы (`suffix` ставит `sentenceEnd`: «по 27 мая.;»). `lapseReported`: `reads` + `GetStudentIdleUcDef`, `data` + `pauseLastDay?` → «… 32 дн., не считая паузы по 23 дек.; студенту было уведомление.»; `lapseRecorded`: `data` + `pauseLastDay?` → «Занятий не было 34 дн., не считая паузы по 23 дек.; предупреждения были.». Отказ чтения или паузы нет — текст Т3.

**`pauseTerm`.** `data` + `mentorFromLastDay?`, `mentorToldLastDay?` из чтения. Вид `new` — в абзац «что даёт» SC-1 шаг 1: «Если пауза продлится по {from} или дольше, ментор получит одно сообщение — по какой день ты на паузе.»; `extend` (идёт и день после) — к строке «сейчас/была»: сообщено — «Ментор получит сообщение с новой датой.», нет — «Если пауза продлится по {from} или дольше, ментор получит сообщение.»; `ended: study` — без строки (SC-7). Выходы + `takenTold`, `extendedTold`, `takenWarnedTold`, `extendedWarnedTold` (label + « Ментор получит сообщение.», `description` — `{none}` / «📅»); код: `mentor !== 'none'` → `…Told`; `again` — без строки (SC-7). Итого 10.

**`keepTerm`.** `KEEP_STATES` + `paused`, `data` + `lastDay?`; `stateOf`: после `open` — `pause.current` → `paused`; текст «ℹ️ Решать уже не нужно: студент на паузе по {date}» (SC-10 шаг 3); `catches` + `ON_PAUSE` → `stay`.

**`studentIdleTask`** (SC-10), тексты — константы в `idle-data.ts`: `lines` + первой `{pauseLine}` «⏸ Была пауза по … — её дни не в счёт.» (`pauseInIdleLastDay`); `facts` после «📊» — `{pausesLine}` (`pause.count > 0`, кирпич); `stalledLine` при паузе в простое — «📨 Дело «Пауза закончилась» у студента с …»; `noticeLine` + «— была пауза по …» / «— 12 дн., была пауза по 23 дек. Напоминаю…». **`newCase`** — точка в конце строки одна (`new-case.view.ts:14`: «23 дек..»).

**C-DEBT-118:** Место — + 4 выхода `…Told`; Триггер — «заявка R-61 `dmg-ui` подана (Ф3, 10 выходов); ответ пакета или второй выход-итог одной строкой».

## 5. Случаи

Пачкой; красный — «нет уведомления, поля, выхода, ветки».

1. `pause-reported.ncode`: `kind` (`it.each`: first; first + `previousLastDay`; moved позже/раньше); `advice` на границах (1/1 — нет, 2/0, 1/2 — да); `pauses` (moved; first 1 — нет; first 2); `idleClosed`, `record.wasDay`; день по зоне школы; ссылка. Красный: уведомления нет.
2. Свежесть: `current.lastDay` равен — `caseDay`, `record.day`, `pauses`; другой, `current` нет, отказ — их нет, `record.wasDay` есть; отказ имени — без `studentName`.
3. Получатели (`NotificationRecipients`, ответ по `input.streamId`): ментор потока — да; ментор другого потока, сам студент — нет. Красный: нет в наборе.
4. `PausesInStream` — строка; `PauseExcept.inner` — «27 мая» без точки.
5. `lapse-reported.ncode`, `lapse-recorded.ncode`: пауза — `pauseLastDay`; нет, отказ — ключа нет.
6. `pause-term.scode`: поля ментора у `new`/`extend`, нет у `none`; выходы (`it.each`) `taken`/`extended` × `mentor` × `lapseAfter`, `again` при `mentor` ≠ `none` — `again`.
7. `keep-term.scode`: пауза идёт → `paused`, `lastDay`, кнопок нет (красный: `resumed`); `ON_PAUSE` → перечитать.
8. `student-idle-task.pcode`: `pauseLine`, `pausesLine`, `stalledLine` по паузе; без паузы — прежние.
9. Превью (`-u` только его файл): `pauseReported` — `paused`, `extended`, `extendedAdvice`, `changed`, `secondPause`, `again`, `record`, `stale` (без имени и свежих строк); `pauseTerm` — строка ментора (вопрос В1 менеджеру); `keepTerm.paused`; `lapseReported.afterPause` (день в мае), `lapseRecorded.afterPause`.
10. Карточки дел (`-u` только `open-school-bot-task-cards.test.ts`): `stream.studentIdle` «после паузы» и «после паузы, напоминание» + их «Новое дело».
11. e2e `study-pause` (ментор — `/start` до паузы): с 5-го дня свой срок `1d` → итог без «Ментор получит сообщение.», ментору ничего; «⏸ Продлить паузу» → «Ещё неделя» → итог с ней, ментору «⏸ … на паузе в потоке «…» по …»; после действий — `await world.settled()`, не `Bun.sleep`; литералы — вне `expect` (D-OS-22).

Фикстуры: `takePause` — `mentor`, чтения — поля ментора и `pause.current`, где нужен вид (стабы не типизированы). Не повторяем: правило порога и `mentor` — домен; тексты — снимки. **Мутации** — да (выбор вида, строк, выхода, состояния): `bunx dmg-core mutate --base 0ea0571c3 --report work/works/2026-12-17-study-pause/mutations.md --tests <тесты фазы>`; новые файлы — `--all`.

## 6. Критерии приёмки

Случаи 1–11 зелёные; `git grep -n "Ментор получит сообщение" -- frontend` — пусто; `bunx dmg-core show openSchoolUi/streams/pauseReported` — событие `open-school/stream/student/pauseReported`, получатели `listStreamMentors`, ссылка `profile`; `bunx dmg-core show openSchoolUi/learning/pauseTerm` — входы прежние; data-keeper: `git diff -M ef6251943 -- platform/ui/src | grep '^-' | grep -E "name:|params|^-    [a-zA-Z]+: \{$"` — пусто; снимки — только добавления, кроме `pauseTerm` (вопрос В1 менеджеру); `bun run check`, `bunx dmg-core docs --check`; UI-13, UI-44, D-OS-20, D-OS-22.

## 7. Документы

`platform/ui/docs/streams.md` § 7 (`:60`) — `pauseReported`, место `shared/`; `platform/ui/docs/learning.md` § 5 (`:39`) — строка ментора, выходы `…Told`; C-DEBT-118; `bun run docs:gen`.

## 8. Не покрыто платформой

Выход без второй строки — обход `{none}`, C-DEBT-118 (§ 4).

## 9. Данные, доступ

**data-keeper — нет:** `name`, `params`, ключи `actions` прежние; новое — выходы, данные экранов, уведомление со ссылкой на прежний `profile` (снимок беседы — plan § 3); критерий — § 6. **security-auditor — нет взгляда:** «новое уведомление» закрыто plan § 5а, получатели — случай 3, чтения — от ментора-получателя (`canSeeIdle`).

## 10. Решено без человека

1. Свежесть — одно условие на `caseDay`, `record.day`, `pauses` → только на две даты — дёшево.
2. `ended: study` — без строки ментора, как SC-7 → дёшево.
3. e2e — `1d` и продление с 5-го дня, не «после занятия»: тот же порог → дёшево.
4. `kind`, `advice` — в коде, вид пишет → дёшево.
5. Общая точка «кончилась занятием» (ревью Ф2 UI, п. 2) — не в Ф3: нового места условия нет (строка ментора читает `data.ended`); кандидат Ф5 → дёшево.

**Риски.** Простой читается при доставке: позанимался или продлил — без свежих строк.

## 11. Вердикты

- **test-designer UI:** согласен — случаи покрывают критерии Ф3 UI.
- **tech-lead UI:** согласен — контракт `0ea0571c3` сходится (`student.events.ts`, `get-student-idle.uc.ts`).
- **Менеджер:** В1 — B: поля ментора в данных прежних примеров «взять»/«продлить» (кроме `studied`); в снимке превью меняются только записи `pauseTerm`, каждая снятая строка возвращается той же плюс фраза о менторе — сдача прикладывает сверку диффа, ревьюер её повторяет. В2 — правка вида `newCase` (`tasks`, одна точка в конце) принята, красный тест — двойная точка. Триггеры data-keeper, security-auditor — взгляд не зовём: имена, `params`, ключи `actions` прежних экранов не меняются (§ 6), уведомление закрыто plan § 5а, получатели — случай 3. П. 6, ритм пачкой, отступления § 10 — приняты.

## 12. Сдача

**Статус:** готово, гейт фазы — за менеджером; без коммита. Сделано § 4, случаи 1–11, документы § 7; домен не тронут.

**Красные запуски** (до кода; описание — шаг 2, раньше тестов):

| Случай | Команда | Падение |
|---|---|---|
| 1–3 | `bun test frontend/streams/logic/src/shared/pause-reported.ncode.test.ts` | `Cannot find module './pause-reported.ncode'` |
| 4 | `bun test frontend/app/src/pauses-in-stream.test.ts`, `…/streams/chat/src/shared/pause-except.test.ts` | нет модуля; `inner` — 2 fail (нет метода) |
| 5 | `bun test …/manage-stream/lapse-{reported,recorded}.ncode.test.ts` | по 1 fail: нет `pauseLastDay` |
| 6 | `bun test …/take-pause/pause-term.scode.test.ts` | 5 fail: выход `taken`/`extended` вместо `…Told`, нет `mentorFromLastDay`, `mentorToldLastDay` |
| 7 | тест на коде `HEAD` (файл кода временно с `HEAD`, затем возвращён) | 2 fail: `Received: "resumed"` |
| 8 | то же для `student-idle-task.pcode.ts` | 11 fail: в данных нет `pauseLine`, `pausesLine` (схема Def шага 2) |
| В2 | `bun test frontend/tasks/chat/src/view-my-tasks/new-case.view.test.ts` | 1 fail: «23 дек..» |
| 9, 10 | `bun test runners/bot/src/ui/open-school-bot.preview.test.ts` | 9 fail — записи `pauseTerm` (строка ментора); новые записи — 17 added |
| 11 | e2e после кода; ручные мутации: `told = false` в `pause-term.scode.ts`; уведомление вне `open-school-bot.ui-app.ts` | `Expected to contain: "Ментор получит сообщение."`; `Expected length: 1, Received length: 0` |

**Охранные:** получатели (случай 3) — манифест написан на шаге 2; мутация `input: { streamId: 'studentId' }` — 1 fail. `PauseExcept.suffix` — характеристика рядом с `inner`.

**Отступления:**
- `take-pause.story.ts` — исход `paused` + 4 выхода `…Told`: без них UI-04 (`arch:check`, 4 нарушения); в § 1 брифа файла не было.
- `PAUSE_TERM_TEXTS.gives` разделён на `gives` + `noReason`: между ними фраза о менторе (SC-1 шаг 1).
- `keepTerm.lastDay` — по `pause.current` без условия на `paused` (выживший мутант: идущая пауза всегда даёт `paused`).
- Примеры: + `pauseTerm.extendQuiet`, `keepTerm.paused`, `lapse{Reported,Recorded}.afterPause`, 9 `pauseReported` (+ `long`); пример `again` — дни в мае (по выжившему мутанту вида).
- Правки прежних тестов под контракт: `pause-term.scode.test.ts` — `mentor: 'none'` в 4 ответах `takePause`; `student-idle-task.pcode.test.ts` З-1 — `pauseLine: ''`, `pausesLine: ''`; `lapse-reported.ncode.test.ts` — ответ `getStudentIdle` в стабе.

**Проверки** (шаг): `lint`, `tslint`, `arch:check` (0), `docs:check`, `docs:links`, `docs:gen:check` — чисто; `docs:gen` — 17 файлов `docs/state`; `test:w` — `frontend/app` 193/0, `frontend/streams/logic` 713/0, `frontend/streams/chat` 39/0, `frontend/learning/logic` 350/0, `frontend/learning/chat` 68/0, `frontend/tasks/chat` 18/0, `platform/ui` 2/0; `bun test runners/bot/src/ui/` + e2e `study-pause`, `streams-lapse`, `streams-inactivity`, `tasks`, `study-hub` — 896/0, 523 снимка. Полный `bun test` — гейт, не запускал.

**Снимки** (`-u` только файла превью; записи переносились в прежний файл по имени, порядок прежний). Превью: удалённых записей 0, добавлено 13, изменено 9 — все `pauseTerm`, каждая снятая строка вернулась той же плюс фраза о менторе. Сверка — `python3 /tmp/claude-1000/s/402084404837/scratchpad/snap-check.py` (разбор `exports[...]` у `HEAD` и рабочей копии: порядок, имена изменённых, вставка со словом «ментор»), rc=0. Карточки дел — 4 записи добавлены, `git diff -U0 … | grep -c '^-[^-]'` — 0.

**Критерии § 6:** `git grep -n "Ментор получит сообщение" -- frontend` — пусто; `bunx dmg-core show openSchoolUi/streams/pauseReported` — событие `open-school/stream/student/pauseReported`, `listStreamMentors`, `profile`, 3 чтения; `bunx dmg-core show openSchoolUi/learning/pauseTerm` — 4 входа прежние; data-keeper — команда § 6 пусто (на рабочей копии).

**Места по признаку:** поиск § 1 повторён — `lapse-reported.view.ts`, `lapse-recorded.view.ts` теперь с `PauseExcept.inner`; «Ментор получит сообщение» — только `platform/ui/src`.

**Мутации** (`mutations.md`, 7 строк): код — 34/32, 1 выживший → упрощение, повтор 3/3; новые `pause-reported.ncode`, `pauses-in-stream` — 31/27, 1 эквивалентный (`moved` с тем же днём домен не шлёт); представления — 23/18/0; `pause-except` — 1/1; новый вид — 20/17, 1 по делу → пример `again` в мае, повтор 20/19/0.

**Ответы.** Крайние случаи: вид × `told` × прошлая пауза; совет на границах 1/1, 2/0, 1/2; свежесть — та же, другая, нет паузы, отказ; день в конце и внутри фразы (май); «как было» с `mentor` ≠ `none`; итог × предупреждение × ментор; `keepTerm` — состояние и отказ `ON_PAUSE`; дело — пауза в простое, только паузы в потоке, напоминание. Лишних тестов нет: тексты — снимки, выбор — тесты кода, путь — один e2e.

**Сомнения ревьюеру:**
1. Свежесть — одно условие и для строки пауз (§ 10 п. 1): позанимался сразу после продления — сообщение «продлена» без строки пауз. Альтернатива — строка пауз при любом удачном чтении; выгода — строка почти всегда; цена — счёт может не сойтись с первой строкой.
2. `NewCaseView` — точка одна по `endsWith('.')`, без знания о датах: строка дела с многоточием («…») потеряет точку. Сейчас таких строк нет (снимки «Новое дело» без изменений).

**Хвосты:**
- В § 1 брифа не было `take-pause.story.ts`: выход экрана без исхода сторис ловит только `arch:check` (UI-04). В листе брифа «новый выход → исход сторис» не напоминается.
- Красные 7 и 8 замаскировал отказ загрузки кодов модуля (UI-06: нет загрузчика `pauseReported`). Первый общий красный прогон тестов модуля после нового уведомления в Def падает целиком, поэтому показ потребовал временного возврата файла с `HEAD`.

### После ревью (`reviews/f3-ui-review.md`, дерево `f67766cf9`)

**Сделано:**
1. *(находка 1)* Тест `pause-lines.test.ts`: «паузу кончило занятие — строки ментора нет» (`mentorExtend` с `ended: 'study'` и обоими днями ментора → `[]`). Красный — удаление `pause-lines.ts:81` → 1 fail. Данные примера `studied` не трогал.
2. *(находка 2)* Майские дни — только в примерах и тестах Ф3:
   - `pauseReported.record` — май: день дела внутри фразы, запись в конце;
   - `pauseTerm.extendQuiet` — май;
   - новый пример `pauseTerm.openMay` («взять», `mentorFromLastDay` в мае);
   - `keepTerm.paused` — `lastDay` в мае;
   - случай З-8 в `student-idle-task.pcode.test.ts` с `pauseInIdleLastDay` в мае.
   Красные — ручная мутация каждого из 7 мест (`sentenceEnd` снять или добавить; код каждый раз возвращался). Каждая даёт 1 fail:
   - `pause-reported.view.ts:40` и `:75` → снимок `pauseReported record`;
   - `pause-lines.ts:66` → `pauseTerm openMay`;
   - `pause-lines.ts:88` → `pauseTerm extendQuiet`;
   - `student-idle-task.pcode.ts:112` и `:173` → случай З-8 «май»;
   - `keep-term.view.ts:52` → `keepTerm paused`.
   Скрипт мутаций: `/tmp/claude-1000/s/402084404837/scratchpad/redmut.py`.
3. *(находка 3)* Карточка «после паузы, напоминание»: дело ментору 14 дек., «Оставить» тем же днём на сутки, напоминание — обход 15 дек., дней — 6.
4. *(находка 4)* e2e: `/start` ментора до паузы.
5. *(вопрос 5, tech-lead UI)* Оставить; тест переименован: «защита: «как было» — выход again без строки ментора, даже при mentor ≠ none (домен так не отвечает: дата прежняя, SC-7)».

**Снимки** — `-u` по одному файлу, в прежний файл перенесены только изменённые записи (скрипт `/tmp/claude-1000/s/402084404837/scratchpad/merge.py`, по имени записи).
- Превью: изменены `pauseTerm extendQuiet`, `keepTerm paused`, `pauseReported record` (все из Ф3), добавлена `pauseTerm openMay`.
- Сверка с `0ea0571c3` — `snap-check.py 0ea0571c3`, rc=0: удалено 0, добавлено 14, порядок прежний, из записей до Ф3 изменены 9 `pauseTerm` — только вставка о менторе.
- Карточки дел: изменены 2 записи Ф3 («напоминание» и её «Новое дело»), снятых строк против `0ea0571c3` — 0.

**Мутации:** код не менялся, менялись примеры и тесты — прогона `mutate` нет; вместо него — ручные мутации выше.

**Проверки** (шаг):
- `lint`, `tslint`, `arch:check` (0), `docs:check`, `docs:links`, `docs:gen:check` — чисто; `docs:gen` — 2 файла (`pauseTerm.md`, `learning/index.md`).
- `test:w`: `frontend/streams/logic` 714/0, `frontend/streams/chat` 39/0, `frontend/learning/logic` 350/0, `frontend/learning/chat` 69/0, `platform/ui` 2/0.
- Тесты бота (`runners/bot/src/ui/`) и e2e `study-pause`, `streams-lapse`, `streams-inactivity`, `tasks`, `study-hub` — 897/0, 524 снимка.

**Поправка сдачи:** сомнение 2 о `NewCaseView` неверно. Многоточие `…` не теряет точку, а получает её («….»); таких строк нет (ревью, «Сомнения сдачи» п. 2).
