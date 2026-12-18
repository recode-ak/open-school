# Бриф Ф1, UI. Пауза в «Моей учёбе»

> Вход — [plan.md](../plan.md) § 3 «Контракт к слою UI», «UI: устройство», «Форма по фазам» (`:222`, `:233`), § 4 Ф1 «UI»; домен — [f1-domain.md](./f1-domain.md) § 4, § 8 (коммит `643f027aa`). Тексты — spec SC-1, SC-2, SC-5, SC-7 (шаг 1, вид «на паузе»), SC-8, SC-14, § 6 «ui» 1–6, 12, 15, 16, «voice» 1, 4. Сверено на `c0f0b81d8`, `dmg-ui` 0.46.0. Режим — новое поведение; хаб и шаг без паузы — сохраняется (кроме значка «⏹», SC-14). Триггеры: data-keeper — нет (новые `name`/`params` только у нового экрана; у прежних — новые действия, `notes` и необязательные поля данных, план § 3 «`id` «Оставить»»); security-auditor — нет (вход — своя запись, право у UC `canPause`, `canSeeIdle`).

## 1. Границы

**Узлы** — `docs/state/openSchoolUi/learning/`: новые `takePause`, `pauseTerm`; `studyHub`, `studyStep`, `myStudy.leads`. Деревья `learning`: описание (`take-pause/`, хаб, шаг, `shared/program-data.ts`, новый `shared/pause-data.ts`), код (`take-pause/`, хаб, шаг, `step-card.ts`, `program-source.ts`), канал (`take-pause/`, хаб, `session-texts.ts`, `step-card-text.ts`), реестры; снимки `runners/bot/src/ui/`; e2e `study-pause.e2e.test.ts`. Форматтер — `platform/kernel/src/local-zone.ts`. Домен — одна строка: `visible: true` у `TakePauseUcDef` (`layer-review.md:32`).

**Вне фазы:** вид «день после», «Как было», «Пауза была по …», строка дней в счёте, строка предупреждения, абзац «закончилась занятием» хаба — Ф2 (нужен счёт без пауз и `asBeforeLastDay`); строка ментора на экране и в итоге — Ф3 (`mentorFromLastDay`, `mentor`); вклады дел, уведомления, состав, карточка — Ф2–Ф6. Снимок карточек дел (`open-school-bot-task-cards.test.ts`) не меняется.

**Поиск по признаку** «значок ⏸ у занятия»: `git grep -n "⏸ Занятие не начато" -- frontend platform/ui/src runners` → `session-texts.ts:27`, `:31` и снимки `runners/bot/src/ui/__snapshots__/`; после фазы — пусто вне снимков-образцов spec. «Пауза» в концепции — `git grep -n -i "пауз" platform/ui/docs/learning.md` — пусто.

## 2. Было → станет

- Хаб живой записи: «⏸ Пауза» по `offer: new`, «⏸ Продлить паузу» по `extend`; на паузе «Учёба: ⏸ На паузе по 30 дек.» и последний абзац «Вернёшься раньше — просто начни занятие: пауза закончится сама.»; паузы не осталось (`no_left`, `count > 0`) — абзац «⏸ Паузы в потоке: не осталось — все 30 дн. использованы.» (SC-2, SC-5).
- «Сейчас: ⏸ Занятие не начато» → «⏹ …» (хаб и шаг занятия, SC-14).
- Начало и возврат занятия на паузе — заметка «⏸ Пауза закончилась — с возвращением.» над шагом (хаб `startSession`/`resumeSession`/`returnSession`, шаг `begin`; SC-8).
- Шаг занятия без занятия на паузе: «⏹ Занятие не начато — начнёшь занятие, пауза по 30 дек. закончится.» (SC-8 «ui»).
- Новый экран срока (SC-1, SC-7 вид «на паузе»), итог над хабом записи (SC-1, шаг 2; SC-7, шаг 2).

## 3. Что уже есть

- Экран срока — `keepTerm` (`write` основное, схема домена в `v.check`, `caught` → перечитать, `write` скрыт во виде); действие строки — `studyHub.open`.
- `DROP_STUDY_CONFIRM`, `DROP_STUDY_AFTER` — `platform/ui/src/streams/shared/idle-data.ts:15`, `:25` (их уже берёт вклад `study-stalled-task.plug.ts:12`).
- Заметки — `stream-idle-term.screen.ts:102`; точка конца фразы у даты — `KeepTermScreenCode.sentenceEnd`. Шаг — `ProgramSource` (`program-source.ts:153`), `StepCard.load` (`step-card.ts:118`). Миры — `LearningWorld` (`learning-world.test-kit.ts:545`), `BotWorld` с часами.
- Долг: T-DEBT-27, Ф6 (`study-hub.scode.ts:257`, примеры `studyHub` `requested`/`declined`) — не наше: фаза не трогает правило выбора записи и эти состояния, пункт остаётся за записью.

## 4. Контракты

**Форматтер дня (У11).** `LocalZone.shortDay(day: string): string` — статический, день школы `ГГГГ-ММ-ДД` → «23 дек.» тем же `Intl`, что `formatShortDate` (через `LocalZone.of('UTC')`); не день — бросок. `@o-scl/kernel` — в зависимости `frontend/learning/logic`. `DayText` (`ДД.ММ.ГГГГ`) не трогаем.

**Тексты** — `platform/ui/src/learning/shared/pause-data.ts`: константы строк SC-1, SC-5, SC-8, общие для хаба, экрана и шага; строка остатка — одна функция-шаблон на оба вида («⏸ Паузы в потоке: осталось N дн. из M» / «… не осталось — все M дн. использованы.», spec § 6 ui 3).

**Сторис `takePause`** (`take-pause/take-pause.story.ts`): label «Пауза в учёбе», `callers: ['user']`, `start`/`screens` — `pauseTerm`; исходы `paused` (выходы `taken`, `extended`) и `left` (выход `left`) — оба `after: StudyHubScreenDef.atExit({ streamId: 'streamId' })`; `leads`: `myStudy`, `resumeStudy`.

**Экран `pauseTerm`** (label «⏸ Пауза»): `params` — `streamId`, `studentId`, `over?: true` (человек просил больше остатка); `reads` — `getStudentIdle`, `getStream`. `data`:

| Поле | Форма |
|---|---|
| `title` | название потока |
| `view` | `new` / `extend` / `none` (= `pause.offer`) |
| `reason?` | `noneReason` при `none` |
| `lastDay?` | `pause.current.lastDay` при `extend` |
| `until?` | `pause.current.until` при `extend` — источник `seenUntil` |
| `left`, `term` | `pause.leftDays`, `pause.termDays` |
| `ends?` | даты кнопок `{ week?, twoWeeks?, left }` (`ГГГГ-ММ-ДД`) |
| `terms` | строки сроков `{ key: 'Nd', label, kind, lastDay }` (`kind` — `week`/`twoWeeks`/`left`, для строки «📅»): «Неделя»/«Ещё неделя» при `ends.week`, «Две недели»/«Ещё две недели» при `ends.twoWeeks`, «Остаток — N дн.» при `left < 14 && left ≠ 7` или `over`; при `none` — пусто |
| `next?` | адрес текущего шага (`getStudentIdle.next`) — «▶️ К учёбе» |

Действия: `term` — строка (`row: { list: 'terms', key: 'key', label: 'label' }`, вход `{ term }`) → `takePause`; `write` — основное, вход `{ term }` с `v.check` по `PauseTermVo`, отказ «Такой срок не подходит — напиши, например, 5d или 2w.»; `study` — `to` `studyStep` (виден при `no_left` и `next`); `drop` — `dropStudent`, `confirm: DROP_STUDY_CONFIRM` (при `no_left`); `toStudy` «🎓 Моя учёба» — `to` хаб (при `none`). `command` `term`/`write`: `{ streamId, studentId, term, ...(view === 'extend' ? { seenUntil: until } : {}) }` (условие tech-lead UI, `f1-domain.md:110`).

`catches`: `PAUSE_TOO_LONG` → `{ to: pauseTerm({ ...params, over: true }), note: tooLong({ leftDays }) }`; `PAUSE_CHANGED` → свой адрес с заметкой `changed`; `SESSION_RUNNING`, `NOT_STUDYING`, `STREAM_NOT_STARTED`, `AWAITS_OUTCOME` (у `takePause` и `dropStudent`) → свой адрес без заметки (вид `none`). Выходы: `taken` «⏸ Ты на паузе по {date}», `extended` «⏸ Пауза продлена: по {date}» — `data { streamId, date }` (дата с точкой конца фразы); `left` «🚪 Ты покинул учёбу в потоке «{title}».» + `DROP_STUDY_AFTER` — `data { streamId, title }`.

**Хаб.** `StudyRecord` + `pause?: { offer, lastDay?, usedUp? }` (`usedUp` — `termDays` при `no_left` и `count > 0`); действия `pause` «⏸ Пауза», `extendPause` «⏸ Продлить паузу» — `to: [PauseTermScreenDef]`, видимость по `offer`; `notes.pauseEnded` «⏸ Пауза закончилась — с возвращением.» (данных нет). `myStudy.leads` + `takePause`.

**Шаг.** `ProgramStepData.step.completion` + `pauseLastDay?` (`ГГГГ-ММ-ДД`, только при идущей паузе); `studyStep.notes.pauseEnded` — тот же текст.

## 5. Случаи

По одному, сверху вниз. Красный — «нет метода, Def, поля», если не сказано иначе.

1. `LocalZone.shortDay`: «2026-12-23» → «23 дек.», «2027-05-27» → «27 мая», совпадает с `formatShortDate` полуночи UTC; «23.12.2026» — бросок (`local-zone.test.ts`).
2. `pause-term.scode.test.ts` (`RuntimeKit`, свой мир по образцу `keep-term.scode.test.ts`): `new`, остаток 30 — `terms` «Неделя»/«Две недели» с ключами `7d`/`14d`, действия `term`, `write`; чтения — по разу. Красный: `PauseTermScreenDef` нет во входе `@o-scl/ui`.
3. Строки сроков по остатку: 14 → неделя и две; 9 → неделя и «Остаток — 9 дн.» (`9d`); 7 → только неделя; 5 → только остаток.
4. `term` `7d` у `new` → вход `takePause` без ключа `seenUntil` (`toStrictEqual`); у `extend` — «Ещё неделя», `seenUntil` = `current.until`.
5. Выходы: `taken` → `{ streamId, date: '23 дек.' }`, `extended`; день без точки («27 мая») — точка своя.
6. `write` `3w` при остатке 18 → `PAUSE_TOO_LONG {leftDays: 18}` → `moved` на `over: true` с заметкой «… осталось 18 дн.»; там `terms` с «Остаток — 18 дн.». `write` `3 недели` → `rejected`, текст формата.
7. `PAUSE_CHANGED` → `stayed` с заметкой; `SESSION_RUNNING` → `stayed` без заметки.
8. `none` по каждой причине (`it.each`, 5): `reason`, `terms` пусто, нет `term`/`write`; `no_left` — `study`, `drop`, `toStudy`; прочие — только `toStudy`. `drop` → `dropStudent`, выход `left`.
9. Хаб (`study-hub.scode.test.ts`, мир + ответ `pause`): `extend` — `extendPause`, без `pause`; `new` — `pause`; `none` (`session`, `no_left`) — ни одного; `record.pause` в данных. Красный: действий нет в Def.
10. Хаб: `startSession` с `pauseEnded` → `moved` на шаг с заметкой; без — без заметки (охранный: прежние тесты `startSession`).
11. Шаг (`study-step.scode.test.ts`): на паузе `completion.pauseLastDay`; `begin` с `pauseEnded` → заметка.
12. Снимки примеров (`open-school-bot.preview.test.ts`, `bun test -u` только его): `pauseTerm` — `new`, `newShort` (остаток 9), `extend`, `over`, `noLeft`, `session`, `awaitsOutcome`, `notStarted`, `notStudying`; `studyHub` — `paused`, `noPauseLeft`; `studyStep` — `pausedNoSession`; разница прежних — только «⏸» → «⏹».
13. e2e `study-pause.e2e.test.ts` (`BotWorld`, часы): хаб → «⏸ Пауза» → «Неделя» → хаб с «⏸ Ты на паузе по …» и «Учёба: ⏸ На паузе по …»; обход на 10-й день простоя — нового дела нет; «▶️ Начать занятие» → шаг с заметкой → хаб «▶️ Учишься». Красный: на хабе нет «⏸ Пауза».

Не повторяем: `offer`, `ends`, отказы — домен; тексты — снимки (D-OS-22). **Мутации** — да: логика выбора строк сроков, `seenUntil`, видимости (`bunx dmg-core mutate --base c0f0b81d8 --tests …`, новые файлы — отдельно).

## 6. Критерии приёмки

Случаи 1–13 зелёные; `git grep -n "⏸ Занятие не начато" -- frontend platform/ui/src` — пусто; `bunx dmg-core show takePause` — входы `studyHub.pause`, `studyHub.extendPause`; снимок карточек дел без разницы; правила UI-03, UI-11, UI-35, UI-36, UI-38, UI-44, UI-49, D-OS-20, D-OS-22, NM-01.

## 7. Документы

`docs/guides/channels/chat.md` «Кнопки» — правило значков «▶️ идёт / ⏹ не идёт / ⏸ только пауза»; `platform/ui/docs/learning.md` § 2 (пятая сторис), § 5 (пауза и занятие); `docs/state/` — `bun run docs:gen`.

## 8. Решено без человека

1. Признак «просил больше остатка» — параметр `over`, а не состояние экрана: `caught` возвращает только переход (`node_modules/dmg-ui/packages/core/src/screen/transition.types.ts:25`), состояние меняют только `locals`. Цена — «Назад» после отказа ведёт на тот же экран без `over` → дёшево.
2. Два исхода `paused` и `left` вместо одного `paused` с выходом `left`: уход — не пауза; цель та же → дёшево.
3. Текст отказа формата — без кода (`5d`, `2w` простым текстом): замечание входа — строка без разметки → дёшево.
4. Форматтер дня — статический `LocalZone.shortDay` в `kernel`, рядом с `formatShortDate` (У11 «рядом»): одна точка формата без копии `Intl` → дёшево.
5. Абзац экрана «В день после паузы напишем — выберешь, что дальше.» — с Ф1: выпуск после всех фаз, обещание исполнит Ф2 → дёшево.
6. *(по ходу)* Хаб — в `shared/` трёх деревьев: импорт хаба для `after` в `take-pause.story.ts` NM-01 считает «вторая сторис открывает» (`node_modules/dmg-ui/packages/core/testing/ui-screen-stories.ts:19`), правило велит переезд (`naming.md:96`); имя и `params` экрана прежние → вернуть — переезд обратно и заявка платформе на эвристику.
7. *(по ходу)* Подсказка своего срока — кирпич `TermHint` в `learning` (`public.ts`), `keepTerm` берёт его же: иначе D-OS-20 (копия «Свой срок — напиши сообщением:») → дёшево.
8. *(по ходу)* Описание выходов `taken`/`extended` — подстановка `{after}` (пусто в Ф1): описание выхода беседа показывает строкой после подписи (`conversation-replies.ts:269`), пустое UI-13 не пропустит; Ф2–Ф3 кладут туда «📅» и строку ментора → дёшево.

## 9. Вердикты

- **test-designer:** согласен — случаи покрывают критерии плана `:282`–`:286`.
- **tech-lead UI:** согласен; домен Ф1 сходится с контрактом (`take-pause.uc.ts`, `study-pauses.ts`, `start-session.uc.ts:34`).

## 10. Сдача

**Статус:** готово, гейт фазы — за менеджером; без коммита. Сделано всё из § 4, случаи 1–13; отступления — § 8, п. 6–8 и ниже.

**Красные запуски** (команда → падение до кода):

| Случай | Команда | Падение |
|---|---|---|
| 1 | `bun test platform/kernel/src/local-zone.test.ts` | `TypeError: LocalZone.shortDay is not a function` (2; третий — бросок — зелёный по факту) |
| 2–3 | `bun test frontend/learning/logic/src/take-pause/pause-term.scode.test.ts` | `SyntaxError: Export named 'PauseTermScreenDef' not found in module '…/platform/ui/src/index.ts'` |
| 9–10 | `bun test frontend/learning/logic/src/my-study/study-hub.scode.test.ts` | 7 fail: нет действий `pause`/`extendPause`, `record.pause`, заметки (охранный — «идёт занятие — кнопок нет») |
| 11 | `bun test frontend/learning/logic/src/shared/study-step.scode.test.ts` | 2 fail: нет `completion.pauseLastDay`, нет заметки (охранный — «паузы нет — дня нет») |
| 12 | `bun test runners/bot/src/ui/open-school-bot.preview.test.ts` | 6 снимков: «⏸ Занятие не начато» и нет «[⏸ Пауза]»; 12 новых |
| 13 | `bun test runners/bot/tests/e2e/study-pause.e2e.test.ts` | `Expected to contain: "⏸ Пауза"` — сторис не была в приложении бота (`open-school-bot.ui-app.ts`) |

**Отступление от ритма:** код экрана срока написан целиком после красного случая 2 — случаи 4–8 зелёные с первого запуска; защиту проверили мутации (ниже). `pause-lines.test.ts` — по находке мутаций, зелёный с первого запуска (поведение уже было).

**Правки тестов:** зелёный `study-hub.view.test.ts:124` — `'⏸'` → `'⏹'` (SC-14, план меняет значок); тесты хаба переехали с экраном в `shared/` без правок содержимого; в red-тест случая 2 добавлены `kind`, `lastDay` строк сроков (контракт § 4 уточнён до зелёного); в `study-hub.scode.test.ts` — строки примеров `paused`, `noPauseLeft` и шапка мира. Мир `LearningWorld`: `OwnSeed.pause`, `withPause`, `withPauseEnded`; пауза по умолчанию при идущем занятии — `offer: none` (`session`), как у домена. Примеры хаба `session*`, `withReviews` получили `pause` (прод-манифест, снимки — «[⏸ Пауза]»).

**Проверки** (шаг, не гейт): `bun run tslint`, `bun run lint`, `bun run arch:check` (0), `bun run docs:gen:check`, `bun run docs:check`, `bun run docs:links` — чисто; `bun run test:w` — `frontend/learning/logic` 318/0, `frontend/learning/chat` 69/0, `frontend/streams/chat` 36/0, `frontend/streams/logic` 682/0; `bun test runners/bot/src/ui/ scripts/` — 1201/0, снимок карточек дел **без изменений** (`git status` — только `open-school-bot.preview.test.ts.snap`: 6 строк «⏸»→«⏹», «[⏸ Пауза]» в 5 примерах хаба, 12 новых; порядок файла сохранён); e2e `study-pause`, `study-hub`, `streams-inactivity`, `streams-lapse` — 17/0. Не запускались: полный `bun test`, весь e2e — гейт фазы.

**Места правки:** `git grep -n "⏸ Занятие не начато" -- frontend platform/ui/src` — пусто; `git grep -n "my-study/study-hub" -- . ':!work'` — пусто (ссылки в `peer-review.md`, `discussion.md:318`, `learning.md`, e2e — поправлены); `bunx dmg-core show openSchoolUi/learning/pauseTerm` — входы `studyHub.pause`, `studyHub.extendPause`.

**Граф:** узлов 800, рёбер 1437 (после); узлы +9: сторис 36→37, экран 57→58, действие экрана 250→257 (`docs/state/index.md`); рёбер до — не замерено: граф базы без второй копии не собрать. `resumeStudy` больше не корень приложения — к нему ведёт `takePause.leads`.

**Файлы по деревьям.** Описание: `learning/take-pause/{take-pause.story,pause-term.screen}.ts`, `shared/{pause-data,study-hub.screen (переезд)}.ts`, `shared/{program-data,study-step.screen}.ts`, `my-study/my-study.story.ts`, `index.ts`, модуль; импорты хаба — по описанию `streams`, `home`, `learning` (путь). Код: `take-pause/pause-term.scode.ts` (+тест), `shared/{study-hub.scode (переезд), study-step.scode, step-card, program-source}.ts`, мир, `package.json` (+`@o-scl/kernel`). Канал: `take-pause/pause-term.view.ts`, `shared/{pause-lines (+тест), term-hint, study-hub.view (переезд), step-card-text, session-texts}.ts`, `public.ts`; `streams/chat/src/keep-student/keep-term.view.ts` — кирпич. Оболочка: `open-school-bot.ui-app.ts` (+сторис), снимки. Ещё: `platform/kernel/src/local-zone.ts` (+тест), `take-pause.uc.ts` — `visible: true`. Генератор: `bunx dmg-core gen story learning take-pause pause-term --write`, заглушки дописаны руками.

**Мутации** (`mutations.md`, 4 строки): изменённые строки `--base c0f0b81d8` — 9/8 убито; новые файлы и хаб — `--all` (не в git). Выжившие — шум: тексты охраны и ошибок, `<`→`<=` у остатка (эквивалентен: ключ `14d` уже есть). По делу — точка «27 мая» в `PauseLines.now` → тест; эквивалентные `&&` у `seenUntil`, `count > 0`, ряд `pause` вида — код упрощён.

**Ответы.** Крайние случаи: остаток 14/9/7/5 и `over`, оба вида, пять причин `none`, отказы трёх родов, точка «мая», занятие и возврат с концом паузы. Лишних тестов нет: тексты — снимки, правило — домен.

**Сомнения ревьюеру.**
1. Переезд хаба ради эвристики NM-01 → альтернатива: заявка `dmg-ui` (импорт только для `after` не «открывает») и хаб обратно → выгода: меньше дифф в чужих модулях; цена: ждать подъёма пакета.
2. `over` в адресе → «Назад» после отказа «больше остатка» ведёт на тот же экран без `over` → альтернатива: заявка платформе на смену состояния из `caught` → цена: лишнее «Назад».

**Хвосты.** Навык не сказал, что сторис нужно внести в `UiAppDef.stories` приложения бота (подсказка генератора говорит «или в `leads`» — этого мало: без строки в приложении кнопка скрыта); нашёл по e2e и `open-school-bot.ui-app.ts`. Описание выхода показывается человеку — узнал из `conversation-replies.ts:269`, в гайде — одной фразой.

### После ревью (`reviews/f1-ui-review.md`, ветка `3b8a8c91d`)

**Сделано:**
1. *(находка 2)* `seenUntil` у `term` при продлении — `expect` входа `takePause` в тесте «итог «продлил»» (`pause-term.scode.test.ts`). Красный ручной мутацией: `term.command` без `input()` → `bun test …/pause-term.scode.test.ts` — 1 fail, этот тест; код возвращён.
2. *(находка 5)* Точка конца фразы у дня — одна: `LocalZone.sentenceEnd` (`platform/kernel/src/local-zone.ts`), тест там же. Красный: `TypeError: LocalZone.sentenceEnd is not a function` (2). Три копии сняты: `pause-term.scode.ts`, `keep-term.scode.ts` (`streams`), `pause-lines.ts`. В `pause-lines.test.ts` остался один случай — что строка «продлить» берёт точку («27 мая.»), правило — в `kernel`.
3. *(находка 7)* Три теста в `pause-term.scode.test.ts`: «🎓 Моя учёба» — хаб с `streamId` записи; без текущего шага «К учёбе» нет; «Покинуть учёбу» с отказом `NOT_STUDYING` — экран перечитан. Красный — каждой ручной мутацией отдельно (`toStudy` → `at({})`; `study` без `next`; `drop` без `caught`) → по 1 fail на свой тест; код возвращён. Хелпер теста `idleOf` получил флаг «шага нет».
4. *(находка 1)* `StudyRecordMarks` с тестом — в `frontend/learning/logic/src/shared/`. `platform/ui/docs/learning.md` § 2: хаб в `shared/` из-за эвристики NM-01 пакета (`UiScreenStories` считает импорт ради `after` «открытием»), правило «экран двух сторис» тут ни при чём; хвост — вернуть хаб, код, вид и `StudyRecordMarks` в `my-study/` после подъёма `dmg-ui`.
5. *(находка 6)* `PauseLines` берёт `DefText.fill` из корня `dmg-ui` (экспорт `packages/core/src/index.ts:43`); своя подстановка снята.
6. *(находка 8)* `local-zone.test.ts`: отказ `shortDay` — `toThrow('Не день школы: «23.12.2026»')`; ручная мутация «пустой текст ошибки» — 1 fail.
7. *(находка 12)* `learning-world.test-kit.ts`: JSDoc `ownStudent` — снова над ним, `pauseOf` — со своим.
8. Домен (разрешение менеджера): `PauseEndedAnswer` — в `platform/domain/src/stream/student/pause-ended-answer.ts`, тест рядом — одно правило «конец по сроку → последний день школы»; случай «паузы не было» снят — его держат тесты UC `startSession`, `returnSession` («без паузы поля нет»). Экспорт из `platform/domain/src/stream/index.ts` — тот же, с нового пути.

**Не сделано (не моё):** находки 3, 4, 9–11 — tech-lead UI, менеджер, заявка платформе; хвост «подсказка генератора „или в `leads`“» — кандидат в заявку (п. 12).

**Проверки** (шаг): `tslint`, `lint`, `arch:check` (0), `docs:gen:check`, `docs:check`, `docs:links` — чисто; `test:w` — `platform/kernel` 30/0, `platform/domain` 1662/0, `backend/stream` 694/0, `frontend/learning/logic` 321/0, `frontend/learning/chat` 68/0, `frontend/streams/logic` 682/0, `frontend/streams/chat` 36/0; `bun test runners/bot/src/ui/ scripts/` — 1201/0, снимки без изменений; e2e `study-pause`, `study-hub`, `streams-inactivity` — 11/0.
