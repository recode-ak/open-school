# Модуль потоков перед Т3: C-DEBT-76, 77, 67, 68 (2026-12-13)

Малая работа технического долга; поручение Нурболата 2026-12-13 (терминал): «технические долги — гонять без моего участия». Координатор — основная сессия; исполнитель — своя сессия в копии `~/dev/worktrees/open-school/stream-prep` (ветка `stream-prep`).

**Вид** — рефакторинг (поведение людей то же, кроме одного случая из критерия C-DEBT-77 — ниже; `node_modules/dmg-core/docs/product/processes/refactoring.md`). **Масштаб** — малая работа; бриф покажет больше одной фазы — сказать координатору до кода.

## Рамка (product)

- **Чья боль:** разработчиков Т3 «Задач» (`work/2026-12-13-tasks-mentor/spec.md`) и следующих работ по потокам. Т3 правит вход в поток (заявка в идущий поток — C-DEBT-76) и уведомления студенту (C-DEBT-77); C-DEBT-67 (три поля старта в `getStream`) и C-DEBT-68 (геттеры темы в `StreamAr`) — путаница того же модуля для нового читателя.
- **Должно быть:** критерии снятия четырёх записей — `docs/roadmap/debt/code.md`, C-DEBT-76, 77, 67, 68 (дословно там); записи удалены; признаков в Корне нет (`arch:check`).
- **Поведение людей:** то же — тексты, экраны, уведомления, права. Единственное изменение — из критерия C-DEBT-77: отказ чтения потока больше не отменяет уведомление студенту о входе — текст приходит без названия потока; образец текста — у ui по [голосу платформы](../../docs/product/about/voice.md), в итог — «было → стало».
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
- **Не покрыто платформой:** зоны места у уведомления нет — `NotificationPresenter` рендерит только по данным (`node_modules/dmg-ui/packages/chat-ui/src/view/notification-presenter.ts:8-28`); заявка не нужна — зона школы приходит фактом сборки.
- **Признак** `...StreamView.entries` остаётся: он метил «момент рядом с днём и временем»; после шага в выходе одно поле старта. Запись удаляется по сути критерия — в «Решено без человека», ревью проверяет.
- **Случаи:** код приветствия — день и время по зоне школы из `startDate` (граница суток: момент, у которого день в UTC и в зоне школы разный); `read-stream.uc.test.ts:101-115` (`startDay`/`startTime`) — удаляется: поле ушло, поведение покрыто тестом кода приветствия; тест-киты `streamOf` (6 файлов) — без двух полей.

**Критерии приёмки.** Признаки C-DEBT-76 (`StudentAr\.createRequested\(`), 77, 68 в Корне/Месте не находятся (`git grep`); записи 76, 77, 67, 68 удалены из `docs/roadmap/debt/code.md`; `bun run check` зелёный; снимки — только два новых `noTitle`. Правила: DOM-02, DOM-04, DOM-19 (`aggregate.md` § 4), ERR-01, UI-41.

**Документы.** `docs/state/` — перегенерация (`bun run docs:gen`); JSDoc затронутых классов и Def; запись долга — удалить; ссылки на C-DEBT-76/77/67/68 — `git grep -n "C-DEBT-6[78]\|C-DEBT-7[67]"`.

**Риски.** Уведомление без названия потока видит студент только при отказе `getStream` от его имени (поток удалён/недоступен) — редкий случай, текст понятен без названия. Фабрика — проверить фикстуры и `scripts/` (`git grep createEnrolled` — только перечисленные места).

**Решено без человека.** (1) C-DEBT-67 — вариант «одно поле — момент», зона школы фактом сборки, без заявки платформе; переиграть — заявка `dmg-ui` «зона места у уведомления» и перенос форматирования в вид. (2) Признак C-DEBT-67 не снимается буквально (см. шаг 4); переиграть — явный список полей выхода `getStream`. (3) Ритм: шаги 1, 2, 4 — тест и красный запуск до кода; шаг 3 — правка под зелёной характеризацией.

**Вердикты.**
- **tech-lead:** согласен — места и читатели сверены `git grep`, наборы статусов совпадают, формат `data/` не меняется.
- **test-designer:** согласен — случаи покрывают критерии; дубли тестов кодов уведомлений переносятся в тест класса; убыль `read-stream.uc.test.ts:101-115` покрыта тестом кода приветствия.

## Задачи

- [ ] Бриф (tech-lead): места, образцы, критерий; утверждения — с источником (`docs/product/people/common.md`, «Утверждение о коде или документе — с источником»)
- [ ] C-DEBT-76 — одна фабрика, вид входа от `StreamAr`, TDD red → green
- [ ] C-DEBT-77 — общая часть уведомлений, TDD
- [ ] C-DEBT-67, C-DEBT-68 — TDD
- [ ] Гейт работы (`bun run check`)
- [ ] Ревью — отдельная комната
- [ ] Итог, фасилитация (обкатка «утверждение — с источником»: «повторов нет» или случай), коммит в ветку

## Журнал

| Когда | Шаг | Формат, участники | Итог |
|---|---|---|---|
