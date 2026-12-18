# Бриф Ф1 «Разбор агрегата»

**Вход:** [spec.md](../spec.md) — SC-0, К-0; модель — § 4, строка «Рефакторинг». [plan.md](../plan.md) — § 1 (П-1), § 4 «Ф1», § 6. Факты кода — [reviews/facts.md](../reviews/facts.md). **Режим — рефакторинг, «поведение сохраняется»:** видимого и записанного ничего не меняется.

**Навыки:** домен — `node_modules/dmg-core/docs/guides/index.md` (Aggregate, State, Repo/DCS/DQS — `aggregate.md`, `state.md`, `repo.md`; код и тесты слоя — `layer-code.md`); правила проекта — `docs/guides/architecture/rules.md`; команды — `docs/guides/ops/commands.md`. Код — классы с ответственностью и API, типы — в `*.types.ts`. `biome check` и `tsc --noEmit` не глушить.

## Контракт

Файл — `platform/domain/src/stream/student/student.ar.ts` (2106 строк). Публичный API `StudentAr` остаётся: каждый публичный метод на месте, с той же сигнатурой и тем же ответом; UC, DCS, DQS, Job, реакции и UI его не замечают. `StudentArDef` (статусы, переходы, отказы), `StudentState`, события, ошибки — не меняются.

Остаются в агрегате: переходы и правки черновика (`transition`, `changeRecord`, `create`, `restore`, `ref`, `stateView`, `viewAt`, всё, что пишет `draft`), простые вопросы о статусе (`is*`, `outcomeCategory`, `endedAt`, шаги).

Уходят в классы-вычислители (только читают; строятся из состояния агрегата и фактов; ничего не пишут; без часов и репозиториев — DOM-14). Образец формы — `StudySessionLog` (`study-session-log.ts`), `StudyPauses` (`study-pauses.ts`):

1. **Простой и «перестал учиться»** — `needsInactivityNotice`, `lapseDue`, `lapseOutlook`, `stalledSweep`, `stalledCase`, `idleCase`, `idleState`, `idleSince`, `idleMs`, `inactiveDays`, `dueNotices` и их private-помощники (`studyGoes`, `idleGoes`, `hasIdleChain`, `noticedAt`, `validLapseWarnings`, `fullDays`, `nextSweep`, `mentorTold`, `mentorDueAt`, `pauseInIdle`, `pauseInIdleBefore`, `lapseStep`). Имя класса — по зоне (например, `StudentIdleChain`).
2. **«Напомнить позже»** — расчёт срока и отказы (`keepUntil`, `keepRefusal`, расчёт `keepEnds`); правка черновика `keep` — в агрегате.
3. **Пауза** — отказы и состояние (`pauseBlock`, `pauseState`, `pauseEnds`, `pauseMentor`, `pauseAt`, `pauseEndedBy`) — в `StudyPauses` или рядом с ним; правки черновика (`takePause`, `endPause`, `resumeStudy`) — в агрегате.

Это ориентир зон, а не список: что из названного на деле пишет черновик — остаётся; что неназванное — только читает и живёт в зоне — уходит. Агрегат около 1000 строк — ориентир, не цель: делить сверх зон не надо.

Типы новых классов — в `*.types.ts` рядом. Экспорт из `index.ts`/`contract.ts` модуля — только если класс нужен снаружи (сейчас — нет: снаружи зовут методы агрегата).

## Порядок (рефакторинг под зелёными)

1. База: `bun test platform/domain/src/stream` и `bun run check` — зелёные до правки; время и число — в отчёт.
2. Зона за зоной: вынос → `bun test platform/domain/src/stream backend/stream` зелёный → коммит зоны. Красное — откат зоны, а не правка теста.
3. Тесты агрегата — **без правки ожиданий**. Новый тест — только на класс-вычислитель, если вынос открыл ветку, которую прежние тесты не держат (сначала покажи пробел мутацией, а не догадкой). Тесты не копировать: тест метода агрегата, который теперь только делегирует, остаётся тестом поведения агрегата (TST-08).
4. В конце — `bun run check` (с `CI=true`: без него bun пишет новые снимки сам) и мутации по новым классам: `bunx dmg-core mutate --report` — строки в `work/works/2026-12-18-leave-return/mutations.md` (образец — `work/works/2026-12-18-stream-signals/mutations.md`).

## Случаи для проверки (test-designer)

1. Все прежние тесты `platform/domain/src/stream`, `backend/stream`, снимки бота — зелёные, `git diff main -- '*.test.ts' '*.snap'` пуст (кроме новых тестов новых классов).
2. `git diff main -- platform/domain/src/stream/student/student.state.ts platform/domain/src/stream/student/student.events.ts platform/domain/src/stream/student/student.errors.ts` пуст.
3. Публичные методы `StudentAr` — тот же список и сигнатуры (сравни `grep -nE '^  [a-zA-Z]+\(' student.ar.ts` до и после — в отчёт).
4. `docs/state/` после `bun run docs:gen` — разница только в «Код:»/путях, если генератор их показывает; изменение смысла — стоп.

## Риски

- Скрытая зависимость от порядка вычислений (простой и пауза читают друг друга): выносить вычислитель простоя вместе с тем, что он читает у паузы, через уже существующий `StudyPauses`.
- Мутации на агрегате долгие — гонять по новым файлам, не по всему модулю.

## Границы

- Только `platform/domain/src/stream/student/` (и новые файлы там). Другие модули, UI, прикладной слой — не трогать; правка нужна — стоп.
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
