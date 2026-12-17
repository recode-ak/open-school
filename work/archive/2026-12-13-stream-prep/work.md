# Модуль потоков перед Т3: C-DEBT-76, 77, 67, 68 (2026-12-13)

Малая работа технического долга; поручение Нурболата 2026-12-13 (терминал): «технические долги — гонять без моего участия». Координатор — основная сессия; исполнитель — своя сессия в копии `~/dev/worktrees/open-school/stream-prep` (ветка `stream-prep`).

**Вид** — рефакторинг (поведение людей то же, кроме одного случая из критерия C-DEBT-77 — ниже; `node_modules/dmg-core/docs/product/processes/refactoring.md`). **Масштаб** — малая работа; бриф покажет больше одной фазы — сказать координатору до кода.

## Рамка (product)

- **Чья боль:** разработчиков Т3 «Задач» (`work/archive/2026-12-13-tasks-mentor/spec.md`) и следующих работ по потокам. Т3 правит вход в поток (заявка в идущий поток — C-DEBT-76) и уведомления студенту (C-DEBT-77); C-DEBT-67 (три поля старта в `getStream`) и C-DEBT-68 (геттеры темы в `StreamAr`) — путаница того же модуля для нового читателя.
- **Должно быть:** критерии снятия четырёх записей — `docs/roadmap/debt/code.md`, C-DEBT-76, 77, 67, 68 (дословно там); записи удалены; признаков в Корне нет (`arch:check`).
- **Поведение людей:** то же — тексты, экраны, уведомления, права. Единственное изменение — из критерия C-DEBT-77: отказ чтения потока больше не отменяет уведомление студенту о входе — текст приходит без названия потока; образец текста — у ui по [голосу платформы](../../../docs/product/about/voice.md), в итог — «было → стало».
- **Не входит:** Т3 (новые виды дел, «Оставить», «перестал учиться»); правка `dmg-*`; живые данные `data/` (формат записей потока и студента не меняется — меняется — стоп и координатору).
- **Порядок:** C-DEBT-76 и 77 — первыми (их правит Т3); 67 и 68 — если хватает малой работы, иначе — в итог «не сделано» с причиной.

## Бриф (tech-lead)

**Цель и режим.** Четыре записи долга модуля потоков сняты при прежнем поведении (кроме уведомлений C-DEBT-77 без названия потока). Режим — поведение сохраняется; одна фаза, четыре шага, после каждого гейт шага зелёный. Масштаб малой работы держится: новых связей модулей нет, чужих контрактов нет, формат записей `data/` не меняется (`StudentState`, `StreamState` не трогаются — шаги ниже меняют только фабрики, вопросы Ar, выход `getStream` и данные уведомлений).

**Границы.** Домен `platform/domain/src/stream/` (`StreamAr`, `StudentAr`, `streamOpen`, `GetStreamUcDef`), прикладной `backend/stream/src/` (`EnrollStudentUc`, `GetStreamUc`, ER `markStreamTopicFinished`, Job `removeStreamTopics`), UI `platform/ui/src/streams/` (два Def уведомлений), `frontend/streams/{logic,chat}/`, сборка UI `runners/bot/src/ui/open-school-bot-codes.ts`. Вне: Т3, `dmg-*`, `data/`.

### Шаг 1 — C-DEBT-76: одна фабрика, вид входа от потока

- **Было:** `StudentAr.createEnrolled` и `createRequested` (`platform/domain/src/stream/student/student.ar.ts:266`, `:294`) различаются статусом и событием; UC выбирает по `stream.isEnrolling()` (`backend/stream/src/student/uc/enroll-student.uc.ts:165-176`), правило `streamOpen` — по другому вопросу `isInProgress()` (`platform/domain/src/stream/student/student.rules.ts:40`). Ловушка — `node_modules/dmg-core/docs/guides/aggregate.md` § 5, первый пункт.
- **Станет:** вопрос потока `StreamAr.entry(): StreamEntry` — `'enrollment'` (набор, `isEnrolling()`), `'request'` (идёт, `isRunning()`), `'closed'`; `streamOpen` отказывает при `'closed'`; одна фабрика `StudentAr.create(input: CreateStudent, at)`, `CreateStudent = EnrollStudent & { entry: StudentEntry }`, `StudentEntry = 'enrollment' | 'request'` (`StreamEntry = StudentEntry | 'closed'`); типы — `stream.types.ts` и `student.types.ts`. UC: `entry === 'closed'` — недостижимо (тот же приём ERR-01, что у `firstStepId`, `enroll-student.uc.ts:158-161`), исход `enrolled`/`requested` — по `entry`.
- **Сохраняемое:** наборы статусов совпадают — `isEnrolling() ∪ isRunning()` = `enrollment ∪ active` = `isInProgress()` (`stream.ar.ts:237`, `:263`, `:270`; `activate.from = ['enrollment']`, `stream.ar.ts:77-78`). Снимок записи и события те же.
- **Случаи:** Ar `create` — `entry: 'enrollment'` → статус `enrolled` и событие `enrolled`; `'request'` → `requested` и событие `requested` (перенос двух describe `student.ar.test.ts:39-87`, не копия); `streamOpen` — тесты `student.rules.test.ts:57-` остаются зелёными без правки (характеризация); UC `enroll-student.uc.test.ts` (набор — `:112-`, идущий — `:233-`) — без правки; `student.json-repo.test.ts:52` — вызов новой фабрики. `StreamAr.entry()` — вопрос, проверяется через потребителей (`aggregate.md` § 3, «Методы-вопросы — через потребителей»).
- **Красный:** тест Ar на `StudentAr.create` до фабрики (tsc/ошибка вызова).

### Шаг 2 — C-DEBT-77: общая часть уведомлений студенту о входе

- **Было:** `enrollment-approved.ncode.ts` и `student-reinstated.ncode.ts` (`frontend/streams/logic/src/…`) повторяют чтение `getStream` + `getGroupInvite` и ссылку `StudyHubScreenDef.at({ streamId })`; `if (!stream.ok) return stream` — отказ отменяет уведомление.
- **Станет:** класс `StreamEntryNotice` (`frontend/streams/logic/src/shared/stream-entry-notice.ts`, типы — `.types.ts`), по образцу `StreamStudentCard` (`shared/stream-student-card.ts`): `static data(read, payload): Promise<StreamEntryData>` — `{ streamTitle?, inviteUrl? }`, отказ любого чтения — поля нет; `static links(payload)` — «Моя учёба» с записью потока. Оба кода делегируют; `studentReinstated` добавляет `progress`. Def: `streamTitle: v.optional(StreamTitle)`, описания — «нет названия — без него», новый пример `noTitle` в каждом. Вид: без названия — «✅ Ментор принял тебя в поток — можно начинать.» и «↩️ Ментор вернул тебя в поток.» (ui/voice сверяют).
- **Сохраняемое:** при прочитанном потоке данные и тексты те же; существующие снимки примеров не меняются (`runners/bot/src/ui/__snapshots__/open-school-bot.preview.test.ts.snap:5266-5345`); добавляются два снимка `noTitle`.
- **Случаи:** `stream-entry-notice.test.ts` — всё прочитано; отказ `getStream` — без `streamTitle`, `inviteUrl` есть; отказ/пусто `getGroupInvite` — без `inviteUrl`; ссылка. Тесты кодов сужаются до делегирования и своего (`progress`) — дубли переносятся в тест класса, не копируются. Снимки — `noTitle`.
- **Признак** `StudyHubScreenDef\.at\(\{ streamId \}\)` в Месте — уходит (ссылку строит класс от `payload.streamId`).

### Шаг 3 — C-DEBT-68: геттеры темы

- **Было:** `topicHandle()`, `topicRemoveAt()` (`stream.ar.ts:418`, `:423`); читатели — ER (`mark-stream-topic-finished.er.ts:34`), Job (`remove-stream-topics.job.ts:38`), `GetStreamUc.removalDay` (`backend/stream/src/stream/uc/get-stream.uc.ts:84-87`), `stream.module.test.ts:124`.
- **Станет:** ER и Job — `stream.topicPlace()?.topic`; день удаления — `StreamAr.topicRemovalDay(day: SchoolDay): string | undefined`; `isTopicDue`, `topicPlace` читают state сами; геттеров нет.
- **Случаи:** характеризация есть — `read-stream.uc.test.ts:118-145` (день удаления), тесты ER/Job и `stream.ar.test.ts:780` (`topicPlace`); шаг — правка под зелёными, новых тестов нет (ритм «пачкой» для рефакторинга — `refactoring.md`, «Реализация»).

### Шаг 4 — C-DEBT-67: одно поле старта в `getStream`

- **Было:** выход `getStream` = `StreamView` (с `startDate`) + `startDay` + `startTime` (`platform/domain/src/stream/stream/uc/get-stream.uc.ts:25-37`); `startDay`/`startTime` читает только приветствие в теме (`git grep -n "startDay\|startTime\b" -- '*.ts'` — `stream-topic-welcome.ncode.ts:24`; остальное — тест-киты и Def уведомления).
- **Станет:** вариант критерия «одно поле — момент»: `startDay`, `startTime` из выхода `getStream` удалены; приветствие получает зону школы при сборке (`StreamTopicWelcomeNotificationCode(zone: LocalZone)`, `StreamsFacts.schoolTimeZone` — как `ProfileFacts.schoolTimeZone`, `frontend/profile/logic/src/profile-codes.ts:36`, `runners/bot/src/ui/open-school-bot-codes.ts:52`) и считает `LocalZone.dayOf`/`formatTime` (`platform/kernel/src/local-zone.ts:104-113`). Зона школы, а не места — старт потока показывается в зоне школы (`docs/decisions.md:127`). Данные Def приветствия не меняются — снимки те же.
- **Не покрыто платформой:** зоны места у уведомления нет — `NotificationPresenter` рендерит только по данным (`node_modules/dmg-ui/packages/chat-ui/src/view/notification-presenter.ts:8`); заявка не нужна — зона школы приходит фактом сборки.
- **Признак** `...StreamView.entries` остаётся: он метил «момент рядом с днём и временем»; после шага в выходе одно поле старта. Запись удаляется по сути критерия — в «Решено без человека», ревью проверяет.
- **Случаи:** код приветствия — день и время по зоне школы из `startDate` (граница суток: момент, у которого день в UTC и в зоне школы разный); `read-stream.uc.test.ts:101-115` (`startDay`/`startTime`) — удаляется: поле ушло, поведение покрыто тестом кода приветствия; тест-киты `streamOf` (6 файлов) — без двух полей.

**Критерии приёмки.** Признаки C-DEBT-76 (`StudentAr\.createRequested\(`), 77, 68 в Корне/Месте не находятся (`git grep`); записи 76, 77, 67, 68 удалены из `docs/roadmap/debt/code.md`; `bun run check` зелёный; снимки — только два новых `noTitle`. Правила: DOM-02, DOM-04, DOM-19 (`aggregate.md` § 4), ERR-01, UI-41.

**Документы.** `docs/state/` — перегенерация (`bun run docs:gen`); JSDoc затронутых классов и Def; запись долга — удалить; ссылки на C-DEBT-76/77/67/68 — `git grep -n "C-DEBT-6[78]\|C-DEBT-7[67]"`.

**Риски.** Уведомление без названия потока видит студент только при отказе `getStream` от его имени (поток удалён/недоступен) — редкий случай, текст понятен без названия. Фабрика — проверить фикстуры и `scripts/` (`git grep createEnrolled` — только перечисленные места).

**Решено без человека.** (1) C-DEBT-67 — вариант «одно поле — момент», зона школы фактом сборки, без заявки платформе; переиграть — заявка `dmg-ui` «зона места у уведомления» и перенос форматирования в вид. (2) Признак C-DEBT-67 не снимается буквально (см. шаг 4); переиграть — явный список полей выхода `getStream`. (3) Ритм: шаги 1, 2, 4 — тест и красный запуск до кода; шаг 3 — правка под зелёной характеризацией.

**Вердикты.**
- **tech-lead:** согласен — места и читатели сверены `git grep`, наборы статусов совпадают, формат `data/` не меняется.
- **test-designer:** согласен — случаи покрывают критерии; дубли тестов кодов уведомлений переносятся в тест класса; убыль `read-stream.uc.test.ts:101-115` покрыта тестом кода приветствия.
- **ui:** согласен (шаг 2, после реализации) — тексты без названия сверены с [голосом](../../../docs/product/about/voice.md) § 2: суть первой строкой (п. 1), без лишнего (п. 9); поток виден на «Моя учёба» по кнопке; в журнал вердикт не попал до ревью — дописан по вопросу reviewer'а.

## Задачи

- [x] Бриф (tech-lead): места, образцы, критерий; утверждения — с источником (`docs/product/people/common.md`, «Утверждение о коде или документе — с источником»)
- [x] C-DEBT-76 — одна фабрика, вид входа от `StreamAr`, TDD red → green
- [x] C-DEBT-77 — общая часть уведомлений, TDD
- [x] C-DEBT-67, C-DEBT-68 — TDD
- [x] Гейт работы (`bun run check`)
- [x] Ревью — отдельная комната
- [x] Итог, фасилитация (обкатка «утверждение — с источником»: «повторов нет» или случай), коммит в ветку

## Журнал

| Когда | Шаг | Формат, участники | Итог |
|---|---|---|---|
| 2026-12-13 | бриф | эстафета в этой комнате: tech-lead, test-designer | одна фаза, четыре шага; утверждения с источником; вердикты «согласен» |
| 2026-12-13 | шаги 1–2 (C-DEBT-76, 77) | эстафета: test-designer → developer, ритм «по одному»: тест и красный запуск до кода | красный — `StudentAr.create` нет (4 fail), `StreamEntryNotice` нет, коды отменяли уведомление (2 fail); зелёный; `tsc` чист; снимки — +2 `noTitle`, прежние без изменений; коммит `0556c524f` |
| 2026-12-13 | шаги 3–4 (C-DEBT-68, 67) | шаг 3 — правка под зелёной характеризацией; шаг 4 — тест и красный до кода | красный — день/время по UTC вместо зоны школы (1 fail); зелёный; записи долга удалены, `docs/state` перегенерирован (4 файла); коммит `57c25c2c1` |
| 2026-12-13 | гейт работы | `bun run check` под `flock` | зелёный: 5840 тестов, 38 с; первый прогон красный на `docs --check` — диапазон строк `:8-28` в пути пакета (хвост) |
| 2026-12-13 | ревью | проверка в отдельной комнате: reviewer; Opus; ≈ 130 тыс. токенов, 3,4 мин (`reviews/review.md` — в git до `b23e92824`) | «замечание»: JSDoc `StartTime` называл источником `getStream` — поправлен (и `StartDay`); `acceptsEntry` — на `entry()`; два дубля тестов кодов уведомлений удалены; два отступления от брифа и вердикт ui — в итог; повторный гейт зелёный |
| 2026-12-13 | итог, фасилитация | менеджер, facilitator | ниже; расход своей комнаты — прочерк: сессия в копии, расход — в итоге работы при слиянии (`bun run trails`) |
| 2026-12-13 | слияние | координатор | `3960984c2` в `main`; `bun run check` на `main` зелёный (5839); расход сессии исполнителя (`bun run trails --worktree`): 11:22–11:39, 137 ходов, ≈ 413 тыс. новых токенов, из них ревью ≈ 147 тыс.; хвост DOC-04 (диапазон строк в пути) — уточнён общий блок школы |

## Итог

**Сделано.** Все четыре записи сняты по критериям и удалены из `docs/roadmap/debt/code.md`.
- **C-DEBT-76.** Одна фабрика `StudentAr.create(input, at)`, вид входа `entry` выбирает поток `StreamAr.entry()` (`'enrollment' | 'request' | 'closed'`); `streamOpen`, выбор вида в `EnrollStudentUc` и флаг `acceptsEntry` `getStream` стоят на этом вопросе.
- **C-DEBT-77.** Общая часть `StreamEntryNotice` (`frontend/streams/logic/src/shared/stream-entry-notice.ts`) у «Заявка принята» и «Возврат в поток»; отказ чтения потока не отменяет уведомление.
- **C-DEBT-68.** Геттеров `topicHandle()`/`topicRemoveAt()` нет: ER и Job берут `topicPlace()?.topic`, день удаления — `topicRemovalDay(SchoolDay)`.
- **C-DEBT-67.** В выходе `getStream` одно поле старта — `startDate`; приветствие в теме считает день и время по зоне школы из сборки кода (`StreamsFacts.schoolTimeZone`).

**Было → стало (единственное изменение для людей, C-DEBT-77).** Поток не прочитался от имени студента — раньше уведомления не было вовсе, теперь:
- «Заявка принята»: «✅ Ментор принял тебя в поток — можно начинать.» и строки кнопок;
- «Возврат в поток»: «↩️ Ментор вернул тебя в поток. Прогресс сохранён: пройдено 7 из 20 шагов.» и строки кнопок.
Прочитанный поток — тексты прежние (снимки не изменились, добавлены два `noTitle`).

**Отклонения от брифа.** (1) Код приветствия получает строку зоны (`schoolTimeZone: string`) и сам строит `LocalZone`, а не `LocalZone` аргументом — как `TimeZoneScreenCode` профиля. (2) Тип `EnrollStudent` переименован в `CreateStudent` с полем `entry`, а не расширен пересечением. (3) `acceptsEntry` переведён на `entry()` по заметке ревью — в брифе его не было.

**Решено без человека** — в брифе: вариант C-DEBT-67 «одно поле — момент» без заявки платформе; признак `...StreamView.entries` остаётся (ревью приняло); ритм шагов.

**Гейт.** База 5834 → 5840 тестов после шагов (+6: подсчёт `test(`/`it(` в диффе тестов и два снимка), после правок ревью — 5839 (−1 дубль); `bun run check` зелёный, ≈ 40 с.

**Убыль тестов** («что защищал → где покрыто»):
- `read-stream.uc.test.ts` «startDay/startTime по зоне школы» → поле ушло из `getStream`; день и время по зоне школы с границей суток — `stream-topic-welcome.ncode.test.ts`;
- `enrollment-approved.ncode.test.ts`: «название и ссылка из чтений», «ответ без ссылки / отказ», «отказ чтения потока» → `shared/stream-entry-notice.test.ts`; код проверяет делегирование;
- `student-reinstated.ncode.test.ts`: «ссылка в группу: адрес / отказ», проверка входа `getStream` → `shared/stream-entry-notice.test.ts`.

**Куда ушли хвосты и кандидаты.**
- Хвост: `dmg-core docs --check` (DOC-04) не принимает диапазон строк `:8-28` в пути пакета, а общий блок разрешает строку `:42` — путь с диапазоном падает на гейте. Координатору: заявка `dmg-core` или пометка в общем блоке «только одна строка» — решает он.
- Долг: записи 67, 68, 76, 77 закрыты; сработавших триггеров других записей нет: `grep -E "stream\.ar\.ts|student\.ar\.ts|get-stream|enroll-student|stream-topic-welcome|enrollment-approved|student-reinstated|streams-codes|open-school-bot-codes|stream-topic-data|mark-stream-topic|remove-stream-topics|student\.rules" docs/roadmap/debt/*.md` — совпадений нет (T-DEBT-27 «при касании» называет другие файлы потоков).
- Кандидатов нет.

## Фасилитация

- **Обкатка «утверждение — с источником»:** `stream-prep` — повторов нет. Утверждения брифа — с путём и строкой или командой; ревью нашло устаревший JSDoc (`StartTime`) — это пропуск в «Документы» шага, а не утверждение без источника. Утверждение итога о триггерах долга сверено командой, а не оставлено «не сверено».
- **Что сработало:** вопрос «вид входа» у потока снял сразу два знания (правило и выбор), а тест кода приветствия на границе суток — заменил тест домена без потери.
- **Что подвело:** (1) шаг «Документы» брифа назвал «JSDoc затронутых Def», но не признак поиска — Def схем данных (`stream-topic-data.ts`) не нашёлся; по листу documentalist искать по признаку (`git grep getStream -- platform/ui`). Правка системы не нужна — правило уже есть, применить. (2) Вердикт ui дан, но не записан до ревью — шляпа в своей же комнате тоже пишет строку вердикта сразу.
- **Правок системы нет.**
