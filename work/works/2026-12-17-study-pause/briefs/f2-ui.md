# Бриф Ф2, UI. Конец паузы и счёт без пауз

> Вход — [plan.md](../plan.md) § 3 «UI: устройство», «Форма по фазам», § 4 Ф2 «UI»; домен — [f2-domain.md](./f2-domain.md) § 4 «Контракт к UI» (коммит `68e8e4f0c`); [ревью Ф1 UI](../reviews/f1-ui-review.md) пп. 3, 10. Тексты — spec SC-1 (шаг 1), SC-4 (шаги 2–3), SC-7, SC-8, SC-9, SC-11. Сверено на `530392f06`, `dmg-ui` 0.46.0. Режим — новое поведение; без паузы — сохраняется (К-15). Триггеры: data-keeper — нет (у прежних экранов `name`, `params` прежние, `actions` и варианты только добавляются: `stepDone.notes`, `sessionTimedOut.notes`, `studyStalledTask.pause`/`extend`); security-auditor — нет (новое чтение `studentLapsed` — `getStudentIdle` от имени самого студента, `canSeeIdle`).

## 1. Границы

**Узлы** — `docs/state/openSchoolUi/learning/` (`pauseTerm`, `takePause`, `studyHub`, `stepDone`, `sessionTimedOut`, `studyStalledTask`), `…/streams/` (`lapseWarning`, `studentLapsed`). Снимки `runners/bot/src/ui/`, e2e `study-pause`.

**Вне фазы:** строка ментора на экране и в итоге, `pauseReported`, «не считая паузы» ментору — Ф3; вклад обычного вида (⚠️, «⏸ Пауза», остаток, «📅»), ссылка «⏸ Пауза» в `lapseWarning` — Ф4; перевод старых тестов на `caseOf`/`settled()` — т15.

**Поиск по признаку:** `git grep -n "'{after}'\|after: ''" -- platform/ui/src frontend` → `pause-term.screen.ts:245`, `:250`, `pause-term.scode.ts:205`, тест `:222`, `:241`; «продлевает идущую» — `git grep -n -E "продлить идущую|пока пауза идёт и остаток" -- platform/ui/src frontend/learning` → `study-hub.screen.ts:81`, `:133`, `:233`, `pause-term.screen.ts:102`, `:122`, `pause-term.scode.ts:34`, `take-pause.story.ts:10`.

## 2. Было → станет

- Экран срока: «день после» (сроки встык), «кончилась занятием» («Как было» и сроки от сегодня), новая пауза в том же простое («Пауза была по …»); строки дней в счёте и предупреждения.
- Итог: выходы `again`, «📅» после предупреждения (К1); `{after}` снят.
- Хаб: абзац «закончилась занятием»; «Продлить» — и в день после.
- Заметка «⏸ Пауза закончилась» — ещё с `stepDone.begin` и «↩️ Я занимался — вернуть».
- Дело «Учёба стоит» — вид конца паузы.
- `lapseWarning`, `studentLapsed` — «не считая паузы по …».

## 3. Что уже есть

- Выходы по случаю — `keptUntil`/`keptQuiet` (`keep-term.screen.ts:114`), зона — `context.timeZone` (`keep-term.scode.ts:109`).
- Заметка перехода — `StudyHubScreenCode.toStep` (`study-hub.scode.ts:358`); заметка уведомления — `NotificationCode.done` (`node_modules/dmg-ui/packages/core/src/runtime/notification-code.ts:44`).
- «📅» двух видов — `StudentIdleTaskPlugCode.lapseLine` (`student-idle-task.pcode.ts:128`); остаток — `PAUSE_TEXTS.left`/`noneLeft`.
- Тест вклада — `TaskCaseHost.caseOf` (`frontend/app/src/task-case-host.test-kit.ts:149`); покой мира — `world.settled()` (`bot-world.ts:270`).

## 4. Контракты

**Тексты** — константы в `pause-data.ts` (`PAUSE_TERM_TEXTS`: `dayAfter`/`studied` второй строки, `asBefore`, строки дней и предупреждения, абзац хаба) и новом `learning/resume-study/stalled-data.ts` (`STALLED_TEXTS`); «не считая паузы» — `streams/shared/lapse-data.ts` (`LAPSE_PAUSE_TEXTS`, его же берёт Ф3). Код заполняет `DefText.fill`, день — `LocalZone.shortDay`/`sentenceEnd`.

**`pauseTerm`.** `data` +: `ended?: 'term' | 'study'` (вид `extend` без `current` — `last.endedBy`); `lastDay` — `current?.lastDay ?? last.lastDay`; `until` — `current?.until ?? last.until` при `extend` (закрывает петлю `PAUSE_CHANGED`); `before?` — `pauseInIdleLastDay` у вида `new`; `days?` — `getStudentIdle.days` у `new`, если > 0; `warnedDay?` — день `lapse.warnAt` по зоне, если `warned`, у `new`. `TermRow.kind` + `asBefore`: строка «Как было — по …» (ключ `asBefore`) первой, при `ends.asBefore`; у `study` — «Неделя»/«Две недели» от сегодня, у `term` — «Ещё …». Строка «📅» — без `asBefore`.

**Выходы** — шесть: `taken`, `extended`, `again` (`description: '{none}'`, `data` + `none: v.literal('')`) и `takenWarned`, `extendedWarned`, `againWarned` (`description: '📅 Если и после паузы учёба будет стоять: {warnAt} — предупреждение, {recordAt} — запишем, что ты перестал учиться.'`, даты по зоне). `again` — `label: '⏸ Ты снова на паузе по {date}'`, по входу `term === 'asBefore'`; `*Warned` — по `lapseAfter`. Поля `after` и схемы `After` нет; исход `paused` — все шесть.

**Хаб.** `record.pause` + `studied?` (последний день; `offer: extend`, `current` нет, `last.endedBy: study`) → абзац «Пауза по … закончилась занятием. Если ещё не до учёбы — сегодня её можно продлить: это та же пауза.» Описания `extendPause`, `offer` и экрана — «идёт или кончилась сегодня».

**Заметки.** `stepDone.notes.pauseEnded` (`PAUSE_TEXTS.ended`) — `begin.done` с `{ to, note }` по `pauseEnded`; `sessionTimedOut.notes.pauseEnded` и `done()` кода по `output.pauseEnded`.

**`studyStalledTask`.** `texts`: `title: '{title}'`, `lines: ['{calmLine}', '{mentorLine}']`, `facts: ['{nextLine}', '{leftLine}', '{lapseLine}']`, `notice: '{notice}'`; `data` + эти поля, `offer`, `pauseLastDay?`. Вид конца паузы — по `pauseInIdleLastDay`: заголовок «⏸ Пауза в потоке «…» закончилась — была по …», пояснение по `offer` (продлить / снова взять / `noneLeftNext`), ментор — датой `mentorLearnsAt` или «уже знает», остаток, «📅» двух видов (SC-9), «Новое дело» «пауза в потоке «…» закончилась». Обычный вид — прежние строки слово в слово, `leftLine`, `lapseLine` пусты. Варианты-переходы на `pauseTerm`: `extend` «⏸ Продлить паузу» («выберешь срок; сегодня это та же пауза»), `pause` «⏸ Пауза» («выберешь срок; это будет новая пауза») — видны только у вида конца паузы по `offer`; порядок — `study`, `extend`, `pause`, `drop`.

**Уведомления.** `lapseWarning.data` + `pauseLastDay?` (из `getStudentIdle`) — первая строка «… N дн., не считая паузы по …»; `studentLapsed` — `reads` + `getStudentIdle`, `data` + `days?`, `pauseLastDay?` (только при паузе) — второй строкой «Занятий не было N дн., не считая паузы по …»; без паузы — текст Т3.

## 5. Случаи

По одному; красный — «нет поля, ветки, выхода».

1. `pause-term.scode`: день после — `ended: term`, «Ещё неделя», `term 7d` → `seenUntil = last.until` (красный: ключа нет — петля).
2. Кончилась занятием: строка `asBefore` первой, сроки «Неделя» от сегодня; без `ends.asBefore` — строки нет; `asBefore` → вход `term: 'asBefore'`, `seenUntil`.
3. Выходы (`it.each`): `taken`/`extended`/`again` × с `lapseAfter` и без → имя выхода и `data` (даты по зоне, `none: ''`).
4. Вид `new`: `before`, `days`, `warnedDay` — есть и нет.
5. `study-hub.scode`: кончилась занятием сегодня — `pause.studied`; день после — нет, `extendPause` виден.
6. `step-done.scode`: `begin` с `pauseEnded` — заметка; без — нет.
7. `session-timed-out.ncode`: `done` с `pauseEnded` — заметка; без — `undefined`.
8. `study-stalled-task.pcode` — новые тесты на `caseOf`: вид конца паузы — варианты по `offer` (`extend` / `pause` / ни одного), `pauseLastDay`; обычный вид — без `pause`/`extend`. Прежние тесты — только `data` + новые поля.
9. `lapse-warning.ncode`, `student-lapsed.ncode`: пауза в простое — поля есть; нет — ключей нет; отказ чтения — без них.
10. Снимки примеров (`open-school-bot.preview.test.ts`, `-u` только его): `pauseTerm` — `dayAfter`, `studied`, `afterPause`, `idleDays`, `warned`; `studyHub` — `pauseStudied`; `lapseWarning`, `studentLapsed` — `afterPause`. Прежние без разницы.
11. Снимок карточек дел (`bun test -u runners/bot/src/ui/open-school-bot-task-cards.test.ts`): `stream.studyStalled` «конец паузы» (продлить, шаг, дата ментора, «📅» до) и «конец паузы, назавтра» («⏸ Пауза», ментор знает, «📅» после, без шага) + их «Новое дело». Разница — только они.
12. e2e: обход в день после → «📋 Новое дело: пауза в потоке … закончилась.» → «▶️ К задаче» → «⏸ Продлить паузу» → «Ещё неделя» → хаб «⏸ Пауза продлена: по …», дел 0; после обхода — `await world.settled()`.

Не повторяем: `offer`, `ends`, `lapseAfter` — домен; тексты — снимки. **Мутации** — да (выбор вида, строк, выхода, видимость): `bunx dmg-core mutate --base 530392f06 --tests <тесты фазы>`.

## 6. Критерии приёмки

Случаи 1–12 зелёные; `git grep -n "'{after}'" -- platform/ui/src` — пусто; `git grep -n "after:" -- frontend/learning/logic/src/take-pause/pause-term.scode.ts` — пусто; `git grep -n "pause-term.screen" -- docs/roadmap/debt/code.md` — `C-DEBT-118`; `git diff ef6251943 -- platform/ui/src` — у прежних экранов `name`, `params` прежние, ключи `actions` не удалены; `bunx dmg-core show takePause` — входы + `studyStalledTask.extend`, `.pause`; правила UI-03, UI-13, UI-36, UI-44, UI-46, D-OS-20, D-OS-22.

## 7. Документы

`platform/ui/docs/learning.md` § 5 (день после, «Как было», абзац хаба), § 7 (дело конца паузы); `platform/ui/docs/streams.md:60` (приставка цепочки); `docs/roadmap/debt/code.md` — `C-DEBT-118`, шапка; `bun run docs:gen`.

## 8. Не покрыто платформой

Выход без второй строки (`ItemTexts`, UI-13) — обход `{none}`, долг `C-DEBT-118`: Место — `pause-term.screen.ts`, выходы без «📅»; Признак `description: '\{none\}'`; Триггер — Ф3 (10 выходов) — заявка `dmg-ui`, второй выход-итог одной строкой или ответ пакета; Снятие — `description` необязателен у выхода. Выходов итога в Ф2 — 6, с Ф3 (строка ментора у `taken`, `extended`; у `again` её нет, SC-7) — 10.

## 9. Решено без человека

1. Строки дней и предупреждения (SC-1 шаг 1, SC-4 шаг 2) — в Ф2: их отложил бриф Ф1 (§ 1), это счёт без пауз; только у вида `new` (в SC-7 их нет) → дёшево.
2. «Как было» — первой в ряду (порядок SC-7) → дёшево.
3. Тексты вклада по виду — строки данных из констант: шаблон Def у вклада один на вид дела (т17) → дёшево.
4. Варианты паузы у обычного вида — Ф4 → дёшево.
5. Два случая снимка карточек, а не один: в «назавтра» — «📅» после, «⏸ Пауза», «уже знает» → дёшево.

**Риски.** До реакции `pauseEnded` хаб уже «Продлить», дела ещё нет — его заведёт сверка.

**Вопросы:** —.

## 10. Вердикты

- **test-designer:** согласен — случаи покрывают критерии плана Ф2.
- **tech-lead UI:** согласен; контракт домена сходится (`get-student-idle.uc.ts`, `take-pause.uc.ts`).

## 11. Сдача

**Статус:** готово, гейт фазы — за менеджером; без коммита. Сделано всё из § 4, случаи 1–12; домен не тронут.

**Красные запуски** (команда → падение до кода):

| Случай | Команда | Падение |
|---|---|---|
| 1 | `bun test …/take-pause/pause-term.scode.test.ts -t "день после"` | `data.ended` — `undefined` (и нет `seenUntil` — петля `PAUSE_CHANGED`) |
| 2 | то же, `-t "занятием"` | подписи «Ещё неделя» вместо «Неделя», строки `asBefore` нет |
| 3 | то же | 5 fail: `after` вместо `none`, выходов `again`, `*Warned` нет |
| 4 | то же, `-t "счёт без пауз"` | `before`, `days` — `undefined` (2 fail) |
| 5 | `bun test …/shared/study-hub.scode.test.ts -t "пауза"` | нет `record.pause.studied` |
| 6 | `bun test …/shared/step-done.scode.test.ts -t "кончило паузу"` | переход без `note` |
| 7 | `bun test …/my-study/session-timed-out.ncode.test.ts` | `TypeError: … notes.pauseEnded.with` — заметки нет в Def |
| 8 | `bun test …/resume-study/study-stalled-task.pcode.test.ts` | 5 fail: вариантов `extend`/`pause` нет, в данных нет `pauseLastDay`, `offer` |
| 9 | `bun test …/manage-stream/{lapse-warning,student-lapsed}.ncode.test.ts` | 3 fail: нет `pauseLastDay`, `days`; `studentLapsed` не читает `getStudentIdle` |
| 10 | `bun test runners/bot/src/ui/open-school-bot.preview.test.ts` | полнота таблиц снимков: новые примеры не в таблице |
| 12 | e2e `study-pause` — ручная мутация (вклад без вида конца паузы) | `Received: "📋 Новое дело: учёба в потоке «JS Core — Поток 2» стоит 5 дн."` |

**Охранные** (зелёные до кода по замыслу): без `ends.asBefore` — строки нет; продление — без строк счёта; обычный вид — без вариантов паузы; отказ чтения простоя у `studentLapsed`.

**Отступления:**
- e2e (случай 12) написан после кода вклада — красный показан ручной мутацией.
- Строки ментора обычного вида тоже в `STALLED_TEXTS` — слова прежние (снимок без разницы).
- Слова «не считая паузы» становятся текстом в одном месте — кирпич `PauseExcept` (`frontend/streams/chat/src/shared/pause-except.ts`), его возьмёт Ф3; схема дня — `PauseLastDay` в `lapse-data.ts`.
- Хаб: пример `pauseStudied` и строка его загрузки в `study-hub.scode.test.ts` (как у `paused`).
- Правки прежних тестов под контракт: `pause-term.scode.test.ts` — `after` → `none` в двух ожиданиях выходов; З-8 вклада — `data` + новые поля; `student-lapsed.ncode.test.ts` — второе чтение в `calls`, заглушка `getStudentIdle`.
- Тест по мутации: «паузы не осталось — строка «не осталось»» во вкладе.
- `docs/state` — 12 файлов (`bun run docs:gen`).

**Проверки** (шаг, не гейт): `lint`, `tslint`, `arch:check` (0), `docs:gen:check`, `docs:check`, `docs:links` — чисто; `test:w` — `frontend/learning/logic` 342/0, `frontend/learning/chat` 68/0, `frontend/streams/logic` 685/0, `frontend/streams/chat` 36/0, `platform/ui` 2/0; `bun test runners/bot/src/ui/` + e2e `study-pause`, `study-hub`, `streams-inactivity`, `streams-lapse`, `tasks` — 877/0; e2e `study-session-notifications` + `scripts/` — 378/0. Не запускались: полный `bun test` — гейт.

**Снимки.** Preview — только добавления (`git diff --stat` — 110 строк): `pauseTerm` ×5, `studyHub.pauseStudied`, `lapseWarning.afterPause`, `studentLapsed.afterPause`; прежние без разницы (сверено разбором записей). Карточки дел — 4 записи: два случая конца паузы и их «📋 Новое дело»; записи обычного вида без разницы.

**Места правки по признаку** (поиск § 1 повторён): `'{after}'`, `after: ''` — пусто; «продлить идущую» — только «… или кончившуюся сегодня» (`study-hub.screen.ts:81`, `pause-term.screen.ts:156`).

**Критерий data-keeper:** `git diff -M ef6251943 -- platform/ui/src | grep '^-' | grep -E "name:|params|^-    [a-zA-Z]+: \{$"` — пусто; к `530392f06` — тоже. Снятые строки — описания, тексты вклада (стали подстановками), `After`, `{after}`.

**Мутации** (`mutations.md`, 4 строки): код с тестами кода — 85/60, выжило 3: два — выбор строк вклада (держит снимок карточек, повтор с ним — 31/25, 0 выживших), один по делу — тест выше; представления со снимками — 32/24, 0; новый `pause-except.ts` (`--all`) — 1/1.

**Ответы.** Крайние случаи: три вида продления (идёт, день после, занятие) × «как было» есть/нет; выходы × предупреждение; счёт — дни 0, прошлая пауза, предупреждение; вклад — `offer` трёх видов, остаток 0, ментор знает/датой, «📅» до и после; уведомления — пауза есть/нет, отказ чтения. Лишних тестов нет: тексты — снимки, выбор — тесты кода, путь — один e2e.

**Сомнения ревьюеру:**
1. Тексты вклада — строки данных: UI-13, UI-44 и голос по описанию их не видят → альтернатива — заявка `dmg-ui` на шаблоны веток вклада (т17) → выгода: текст в Def; цена — ждать пакета.
2. «Как было» — первой кнопкой в ряду из трёх → альтернатива — отдельным рядом; решает ux.
3. Строка ментора у вида конца паузы без зоны (хозяин — уведомление) пуста: «Новому делу» нужен только `notice`.

**Хвосты.** `bun test -u` переписывает порядок всего снимка превью (877 строк диффа при 5 новых записях) — порядок вернул сверкой записей с `HEAD`, дифф — только добавления; `--ci` новые снимки всё равно пишет. Моя попытка вернуть снимок `git checkout` заблокирована правилом — вместо неё `-u` одного файла.

### После ревью (`reviews/f2-ui-review.md`, дерево `25d6a2a58`)

**Сделано:**
1. *(находка 1, ветка `daysAroundWarned`)* Пример `pauseTerm.afterPauseWarned` в превью — «Пауза была по …» с короткими днями и строкой предупреждения. Красный: мутация ветки `daysAroundWarned` → `daysAround` (`pause-lines.ts`) → `bun test runners/bot/src/ui/open-school-bot.preview.test.ts` — 1 fail, `pauseTerm afterPauseWarned`; код и снимок возвращены (`cmp` — совпадает).
2. *(находка 1, `offer: none` у вклада)* В тест «паузы не осталось» (`study-stalled-task.pcode.test.ts`) — `calmLine: PAUSE_TERM_TEXTS.noneLeftNext`. Красный: мутация `noneLeftNext` → `calmNew` (`study-stalled-task.pcode.ts`) → 1 fail, этот тест; код возвращён.
3. *(находка 2, частично)* Внутри экрана срока «кончилась занятием» — одно условие: `terms()` берёт `ended` из `extendable()`, своего условия нет. Общая точка для хаба и экрана (`fe-app`) — не в этой фазе: кандидат в Ф3, если она тронет `offer`.
4. *(находка 3)* Описание действия `term` — с «как было».
5. *(находка 4)* Тест «дней в счёте нет…» разделён на два: «без паузы в простое и предупреждения — только дни» и «дней нет и предупреждения не было — строк счёта нет».

**Не сделано (не моё):** п. 5, сомнение 1 (т17), ловушка копии ревью — менеджеру; ширина ряда «Как было» — ux на приёмке.

**Проверки** (шаг): `test:w` — `frontend/learning/logic` 344/0, `frontend/learning/chat` 68/0; `bun test runners/bot/src/ui/` + e2e `study-pause` — 841/0; `tslint`, `lint`, `arch:check` (0), `docs:check` — чисто; `docs:gen` — 2 файла (`pauseTerm.md`, `learning/index.md`). Снимок превью — только добавление одной записи (`git diff --stat` — 17 строк), порядок файла сохранён.
