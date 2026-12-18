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

## Сдача

- `CI=true bun run check` — pass; время и число тестов (база — 7208 тестов, 39 с).
- Строк в `student.ar.ts` до и после; новые файлы и их строки.
- Отклонения от брифа — списком с причиной; убыль тестов — «что защищал → где покрыто» (ожидается: убыли нет).
- Коммиты в ветку `leave-return`, по зоне; сообщения на русском, со строкой `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push нет.
- Отчёт — разделом «Сдача исполнителя Ф1» в конце этого файла; менеджеру — коротко в ответ.

## Стоп и вопрос менеджеру

- Нужно поменять ожидание теста, снимок, `StudentState`, событие или ошибку.
- Нужна правка вне `student/` или новая связь.
- Нехватка `dmg-core` — черновик заявки в `work/works/2026-12-18-leave-return/requests/`, стоп.
