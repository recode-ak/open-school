# Бриф Ф1 «Разбор агрегата»

**Вход:** [spec.md](../spec.md) — SC-0, К-0; модель — § 4, строка «Рефакторинг». [plan.md](../plan.md) — § 1 (П-1), § 4 «Ф1», § 6. Факты кода — [reviews/facts.md](../reviews/facts.md). **Режим — рефакторинг, «поведение сохраняется»:** видимого и записанного ничего не меняется.

**Навыки:** домен — `node_modules/dmg-core/docs/guides/index.md` (Aggregate, State, Repo/DCS/DQS — `aggregate.md`, `state.md`, `repo.md`; код и тесты слоя — `layer-code.md`); правила проекта — `docs/guides/architecture/rules.md`; команды — `docs/guides/ops/commands.md`. Код — классы с ответственностью и API, типы — в `*.types.ts`. `biome check` и `tsc --noEmit` не глушить.

## Контракт

Файл — `platform/domain/src/stream/student/student.ar.ts` (2106 строк). Публичный API `StudentAr` остаётся: каждый публичный метод на месте, с той же сигнатурой и тем же ответом; UC, DCS, DQS, Job, реакции и UI его не замечают. `StudentArDef` (статусы, переходы, отказы), `StudentState`, события, ошибки — не меняются.

Остаются в агрегате: переходы и правки черновика (`transition`, `changeRecord`, `create`, `restore`, `ref`, `stateView`, `viewAt`, всё, что пишет `draft`), простые вопросы о статусе (`is*`, `outcomeCategory`, `endedAt`, шаги).

Уходят в классы-вычислители (только читают; ничего не пишут; без часов и репозиториев — DOM-14). **Вход класса** — состояние записи (`StudentState` или его части), уже посчитанные агрегатом величины (например, `lastActivityAt()`, `StudySessionLog`, `StudyPauses`) и факты из аргументов метода. Класс `student.ar.ts` не импортирует (цикла нет) и не считает заново то, что считает агрегат (одно знание). Образец формы — `StudySessionLog` (`study-session-log.ts`), `StudyPauses` (`study-pauses.ts`):

1. **Простой и «перестал учиться»** — `needsInactivityNotice`, `lapseDue`, `lapseOutlook`, `stalledSweep`, `stalledCase`, `idleCase`, `idleState`, `idleSince`, `idleMs`, `inactiveDays`, `dueNotices` и их private-помощники (`studyGoes`, `idleGoes`, `hasIdleChain`, `noticedAt`, `validLapseWarnings`, `fullDays`, `nextSweep`, `mentorTold`, `mentorDueAt`, `pauseInIdle`, `pauseInIdleBefore`, `lapseStep`). Имя класса — по зоне (например, `StudentIdleChain`).
2. **«Напомнить позже»** — расчёт срока и отказы (`keepUntil`, `keepRefusal`, расчёт `keepEnds`); правка черновика `keep` — в агрегате.
3. **Пауза** — отказы и состояние (`pauseBlock`, `pauseState`, `pauseEnds`, `pauseMentor`, `pauseAt`, `pauseEndedBy`) — своим классом рядом с `StudyPauses` (сам `StudyPauses` не расширять); правки черновика (`takePause`, `endPause`, `resumeStudy`) — в агрегате.

Занятия уже живут в `StudySessionLog`: в агрегате — только правки черновика, зоной Ф1 не идут.

Это ориентир зон, а не список: что из названного на деле пишет черновик — остаётся; что неназванное — только читает и живёт в зоне — уходит. Агрегат около 1600–1700 строк (зоны ≈ 400–500 строк) — ориентир, не цель: делить сверх зон не надо.

Типы новых классов — в `*.types.ts` рядом. Экспорт из `index.ts`/`contract.ts` модуля — только если класс нужен снаружи (сейчас — нет: снаружи зовут методы агрегата).

## Порядок (рефакторинг под зелёными)

1. База: `bun test platform/domain/src/stream` и `bun run check` — зелёные до правки; время и число — в отчёт.
2. Зона за зоной: вынос → полный `CI=true bun run check` (≈ 40 с) зелёный → коммит зоны. Красное — чинить перенос руками, а не тест; вернуть файл к коммиту (`git restore`, `checkout`) — только с разрешения менеджера (деструктивный git, AGENTS.md).
3. Тесты агрегата — **без правки ожиданий**. Тесты не копировать: тест метода агрегата, который теперь только делегирует, остаётся тестом поведения агрегата (TST-08). **T-DEBT-27** (живые мутанты в `student.ar.ts`, триггер сработал): выжившие мутанты в перенесённом коде — давние пробелы; где выживший прячет ветку поведения зоны — тест-характеризация (написан и зелёный **до** переноса, зелёный после); остальные — строкой в T-DEBT-27 (`docs/roadmap/debt/tests.md`) с путём нового файла.
4. В конце — `CI=true bun run check` (без `CI=true` bun пишет новые снимки сам) и мутации: `bunx dmg-core mutate --base <SHA базы Ф1> --report work/works/2026-12-18-leave-return/mutations.md <новые файлы> platform/domain/src/stream/student/student.ar.ts` (образец строк — `work/works/2026-12-18-stream-signals/mutations.md`; связь тестов — `node_modules/dmg-core/docs/reference/mutate.md` § 3).

## Случаи для проверки (test-designer)

База сравнения — `B=$(git merge-base HEAD main)` на начало Ф1 (`main` уходит вперёд), записать SHA в отчёт.

1. Все прежние тесты `platform/domain/src/stream`, `backend/stream`, снимки бота — зелёные, `git diff $B -- '*.test.ts' '*.snap'` пуст (кроме тестов-характеризаций, § «Порядок» п. 3).
2. `git diff $B -- platform/domain/src/stream/student/student.state.ts platform/domain/src/stream/student/student.events.ts platform/domain/src/stream/student/student.errors.ts` пуст.
3. Публичные методы `StudentAr` — тот же список и сигнатуры: `tsc --noEmit` по всем потребителям зелёный, плюс сравнение объявлений до и после (сигнатуры многострочные — сравнивай через `bunx tsc --declaration --emitDeclarationOnly` по файлу или вывод `d.ts` из сборки; список — в отчёт).
4. `docs/state/` после `bun run docs:gen` — разница только в «Код:»/путях, если генератор их показывает; изменение смысла — стоп.

## Документы

- `platform/domain/docs/stream.md` § 11 «Связанные файлы»: «Простой (§6): правило — student.ar.ts» — после Ф1 указать новый файл зоны простоя; другие места концепции, называющие `student.ar.ts` правилом вынесенных зон, — так же (`grep -n 'student.ar' platform/domain/docs/*.md`).
- `docs/state/` — `bun run docs:gen`; разница — в коммит (ожидается только «Код:»/пути).

## Риски

- Скрытая зависимость от порядка вычислений (простой и пауза читают друг друга): выносить вычислитель простоя вместе с тем, что он читает у паузы, через уже существующий `StudyPauses`.
- Мутации на агрегате долгие — гонять по новым файлам, не по всему модулю.

## Границы

- Код — только `platform/domain/src/stream/student/` (и новые файлы там); документы — `platform/domain/docs/stream.md`, `docs/state/` (генерация), строки T-DEBT-27 в `docs/roadmap/debt/tests.md`. Другие модули, UI, прикладной слой — не трогать; правка нужна — стоп.
- `node_modules` не править; деструктивный git — нет; `data/` — не трогать.

## Что сдать

- `CI=true bun run check` — pass; время и число тестов (база — 7208 тестов, 39 с).
- Строк в `student.ar.ts` до и после; новые файлы и их строки.
- Отклонения от брифа — списком с причиной; убыль тестов — «что защищал → где покрыто» (ожидается: убыли нет).
- Коммиты в ветку `leave-return`, по зоне; сообщения на русском, со строкой `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push нет.
- Отчёт — разделом «Сдача исполнителя Ф1» в конце этого файла; менеджеру — коротко в ответ.

## Стоп и вопрос менеджеру

- Нужно поменять ожидание теста, снимок, `StudentState`, событие или ошибку.
- Нужна правка вне `student/` или новая связь.
- Нехватка `dmg-core` — черновик заявки в `work/works/2026-12-18-leave-return/requests/`, стоп.

## Сдача исполнителя Ф1

**Статус:** готово. База сравнения `B` = `b0076b823` (`git merge-base HEAD main`). Коммиты: `9a1e57462` (простой и цепочка срока), `554de3e7e` («Напомнить позже»), `69a4e82ba` (пауза), последний — правка комментариев агрегата, `mutations.md` и эта сдача (SHA — в ответе менеджеру).

**Сделано.** Три класса-вычислителя в `platform/domain/src/stream/student/`, каждый только читает, `student.ar.ts` не импортирует, часов и репозиториев нет; публичные методы `StudentAr` делегируют:

| Файл | Строк | Что | Вход |
|---|---|---|---|
| `student-idle-chain.ts` (`StudentIdleChain`) | 425 | зона 1: `needsInactivityNotice`, `lapseDue`, `lapseOutlook`, `stalledSweep`, `stalledCase`, `idleCase`, `idleState`, `idleSince`, `idleMs`, `inactiveDays`, `dueNotices`, `noticedAt`, `hasIdleChain`, `validLapseWarnings`, `pauseInIdle`, `pauseInIdleBefore`, `mentorTold`, `mentorDueAt`; private — `studyGoes`, `idleGoes`, `lapseStep`, `fullDays`, `nextSweep` | поля записи (`Pick<StudentState, …>`) и `lastActivityAt()` агрегата |
| `student-idle-chain.types.ts` | 24 | `DueNotices`, `LapseStep` (были в агрегате) | — |
| `mentor-keep-rule.ts` (`MentorKeepRule`) | 77 | зона 2: `keepEnds`, `keepUntil`, `keepRefusal` | `status`, `pauses`, `StudentIdleChain` |
| `mentor-keep-rule.types.ts` | 10 | `KeepError` (был в агрегате) | — |
| `study-pause-rule.ts` (`StudyPauseRule`) | 120 | зона 3: `pauseBlock`, `pauseState`, `pauseEnds`, `pauseMentor`, `pauseEndedBy`; `StudyPauses` не расширен | список пауз, `{ inProgress, enrolled }` агрегата, `StudySessionLog`, `StudentIdleChain` |
| `study-pause-rule.types.ts` | 7 | `PauseRecord` | — |

`student.ar.ts`: 2106 → 1682 строк (`wc -l`). В агрегате остались переходы, все правки черновика (`noticeInactivity`, `recordLapse`, `takePause`, `keep`, `resumeStudy`, `clearIdle`, `endPause`, занятия), простые вопросы о статусе и шагах, `lastActivityAt`, `pauseAt`; вычислители строятся заново на каждый вызов из текущего `this.state` (`idle()`, `keepRule()`, `pauseRule()` — как `sessions()`), так что чтения после `change` в `takePause` (`lapseAfter`) видят новое состояние, как раньше. Тела перенесены дословно; замены — только `this.state`/`this.pauseAt(at)` → поле класса / `StudyPauses.currentOf`, `this.isInProgress()`/`isEnrolled()` → `record.inProgress`/`enrolled`, `this.lastActivityAt()` → поле. Экспорт из `index.ts`/`contract.ts` не нужен — снаружи зовут методы агрегата.

Документы: `platform/domain/docs/stream.md` § 11 — «Простой (§6): правило — `student-idle-chain.ts` (команды обхода и сброс цепочки — `student.ar.ts`)»; строка `stream.md:92` (сброс цепочки действиями) верна как есть — `resumeStudy` в агрегате. `docs/state/` — `bun run docs:gen` разницы не дал (`git status --short docs/state` пусто).

**Проверки (случаи брифа).**
1. `git diff b0076b823 -- '*.test.ts' '*.snap'` — пусто. Тесты-характеризации не понадобились (ниже, «Мутации»).
2. `git diff b0076b823 -- …/student.state.ts …/student.events.ts …/student.errors.ts` — пусто.
3. Публичный API `StudentAr`: снят компилятором TS (скрипт на `ts.createProgram` по `student.ar.ts`, все не-private члены экземпляра и статики с полной сигнатурой, `NoTruncation`) до правки и после каждой зоны — 84 строки, `diff` пуст. Список: `activate`, `approve`, `belongsToStream`, `choosePreference`, `complete`, `completeStep`, `continueSession`, `creditStep`, `currentStepId`, `decline`, `drop`, `endSession`, `endSessionOnSwitch`, `endedAt`, `graduatedAt`, `hasCompleted`, `hasIssued`, `hasNoSteps`, `hasOpenSession`, `holdsAlumniBasis`, `idleCase`, `idleMs`, `idleSince`, `idleState`, `inactiveDays`, `isEnrolled`, `isGraduate`, `isInProgress`, `isLearning`, `isMember`, `isOwnedBy`, `isPassed`, `isRequested`, `isTerminal`, `issueStep`, `keep`, `keepEnds`, `keepInGroup`, `lapseDue`, `lapseOutlook`, `lastActivityAt`, `lastStudyAt`, `moduleSign`, `needsInactivityNotice`, `needsSessionTick`, `neverStarted`, `noteLeftGroup`, `noticeInactivity`, `outcomeCategory`, `outcomeSigns`, `pauseAt`, `pauseEnds`, `pauseInIdle`, `pauseMentor`, `pauseState`, `programDoneAt`, `recordLapse`, `reinstate`, `removeFromGroup`, `returnSession`, `reviewAnchor`, `sessionStats`, `stalledCase`, `stalledSweep`, `startSession`, `studyMoments`, `studyTimeOf`, `takePause`, `tickSession`, `view`, `viewAt`, `wantsToContinue`; статика — `create`, `restore`; унаследованные от `Aggregate` — без изменений. `tsc --noEmit` по всему репо — в гейте, зелёный.
4. `docs/state/` — без разницы (п. 3 «Сделано»).

**Гейт** (`CI=true bun run check`, все шаги `ok`): база — 7208 тестов, 33 с; после зоны 1 — 7208 / 27 с; зоны 2 — 7208 / 30 с; зоны 3 — 7208 / 59 с (машина занята соседним прогоном); итог перед этим коммитом — 7208 / 30 с. `bun test platform/domain/src/stream` — 1204 pass до и после.

**Мутации.**
- База до переноса (T-DEBT-27, шаг test-designer): `bunx dmg-core mutate --all platform/domain/src/stream/student/student.ar.ts` на `721b68f17` — 491 мутант: убито 439, выжило 12, отсеяно типами 40; 497,8 с. Выжившие — все вне зон Ф1: описания полей `StudentView` (`student.ar.ts:268-278`, 7 — строки `v.description`/`F.boolean`), `>`→`>=` в `lastActivityAt`, `programDoneAt`, `lastStudyAt` (`:601`, `:617`, `:646` — равносильны: равный момент даёт тот же максимум), `'undecided'`→`''` в `choosePreference` (`:1045`) и `&&`→`||` в `changeRecord` (`:1698`) — оба уже в T-DEBT-27. В строках зон простоя, «Напомнить позже» и паузы выживших нет — характеризация не нужна, строк в T-DEBT-27 не прибавлено. Прогон без `--report` (перебор всего файла на базе, а не изменённых строк) — итог здесь.
- Ф1: `bunx dmg-core mutate --base b0076b823 --report …/mutations.md student-idle-chain.ts mentor-keep-rule.ts study-pause-rule.ts student.ar.ts` — 161: убито 147, выжило 0, отсеяно типами 14; 135 с. Ложных 0.

**Отступления:**
1. **`pauseAt` остался в агрегате**, хотя бриф называет его в зоне паузы: публичный вопрос в одну строку над `StudyPauses.currentOf`, его читает правка черновика `resumeStudy`; перенос дал бы делегат ради делегата. Вычислители берут идущую паузу у `StudyPauses.currentOf` сами — знание одно (`StudyPauses`).
2. **`PAUSE_BLOCKS` (причина → отказ `takePause`) остался в агрегате** рядом с `takePause`: причину даёт `StudyPauseRule.pauseBlock`, отказ возвращает команда — переносить таблицу значило бы добавить новый метод правила, а это уже перепроектирование.
3. **`needsInactivityNotice` и `idleSince` целиком в `StudentIdleChain`**, агрегат делегирует; `idleSince` считается в классе из `lastActivityAt()` агрегата и `activeSince` — `lastActivityAt` (общий для занятий и простоя) остался в агрегате, как велит бриф.
4. **Каждый делегат строит вычислитель заново** и тем считает `lastActivityAt()` даже там, где он не нужен (например, `noticedAt` в `keepRefusal`): чисто, без часов; время тестов не изменилось.

**Пробелы:** нет — выживших в перенесённом коде нет ни на базе, ни после (`mutations.md`).

**Удалённые и изменённые тесты.** Нет: `git diff b0076b823 -- '*.test.ts' '*.snap'` пуст; убыли нет (7208 до и после).

**Два вопроса.** Крайние случаи — те же, что держали тесты агрегата: каждый перенесённый оператор убит ими (161/147, 14 — типы). Лишних тестов нет: новых тестов нет, прежние остались тестами поведения агрегата (TST-08).

**Сомнения.**
- `MentorKeepRule` и `StudyPauseRule` берут `StudentIdleChain` готовым — зависимость вычислителей друг от друга (паузе нужен `mentorDueAt`, «Напомнить позже» — `noticedAt`, `idleCase`). Порядок вычислений прежний, но ревью стоит посмотреть, не удобнее ли следующей фазе (просьба вернуться) другая нарезка.
- Описания полей `StudentView` (`student.ar.ts:268-278`) не держит ни один тест и нет их в `docs/state/` (`grep -rl 'выбывший студент не завершил ни одного шага' docs/state` — пусто): вне зон Ф1, не разбирал.

**Хвосты (вне границ, не правил).**
- `scripts/prior-sweep.ts:33` — комментарий «порядок проверок — как в `StudentAr.dueNotices`/`lapseStep`/`lapseOutlook`»: `dueNotices` и `lapseStep` теперь в `StudentIdleChain`.
- `platform/domain/src/stream/student/student.ar.test.ts:1510` — комментарий «мутация … в `studyGoes` (`student.ar.ts:1765`)»: `studyGoes` теперь в `student-idle-chain.ts`; тест не правил (дифф тестов должен быть пуст).
