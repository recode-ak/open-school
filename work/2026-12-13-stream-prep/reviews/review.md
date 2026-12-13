# Ревью: stream-prep (C-DEBT-76, 77, 67, 68)

Артефакт: `git diff 8e318eb2d..HEAD` (коммиты `0556c524f`, `57c25c2c1`). Против чего проверял: «Рамка» и «Бриф (tech-lead)» в `work.md`, критерии снятия C-DEBT-67, 68, 76, 77 (`git show 8e318eb2d:docs/roadmap/debt/code.md`). Режим — поведение сохраняется.

## Находки

**Важное**

1. `platform/ui/src/streams/shared/stream-topic-data.ts:14-15`: JSDoc схемы `StartTime` говорит «его называет домен (`getStream`) — у уведомления в место зоны места нет». После шага 4 это неверно: время считает код приветствия (`stream-topic-welcome.ncode.ts:37`) по зоне школы, которую получает при сборке. Нарушен пункт брифа «Документы: JSDoc затронутых классов и Def». Что сломается: новый читатель ищет `startTime` в выходе `getStream`, а его там нет. Это та самая путаница, которую снимал C-DEBT-67. Причина — `не применено`. → developer.

**Заметки**

2. `backend/stream/src/stream/uc/get-stream.uc.ts:77`: `acceptsEntry: stream.isInProgress()`. Флаг для UI «поток принимает вход» опирается не на тот вопрос, на котором теперь стоят `streamOpen` и выбор вида (`StreamAr.entry()`). Наборы статусов совпадают (`stream.ar.ts:237-284`, `activate.from = ['enrollment']`), так что поломки сегодня нет. Но остался третий читатель знания «принимает ли поток вход», и он сидит на отдельном вопросе. Это та же ловушка `aggregate.md` § 5, что и в C-DEBT-76. Критерий C-DEBT-76 сформулирован буквально («правило `streamOpen` и выбор вида») и выполнен. Вариант — `stream.entry() !== 'closed'`, сейчас или при Т3. → tech-lead.
3. Б-3 (`docs/roadmap/debt/README.md` § 3.1), дубли уровня:
   - `frontend/streams/logic/src/decide-enrollment-request/enrollment-approved.ncode.test.ts:50` («отказ чтения потока — без названия») повторяет `frontend/streams/logic/src/shared/stream-entry-notice.test.ts:48`;
   - `frontend/streams/logic/src/reinstate-student/student-reinstated.ncode.test.ts:81` по-прежнему проверяет вход вызова `getStream`, а это уже проверено в `stream-entry-notice.test.ts:35`.

   Бриф требовал: «дубли переносятся в тест класса, не копируются». Свой тест у reinstated — `:130` (при отказе потока прогресс остаётся), он нужен. → test-designer / developer.
4. Два отступления от брифа не названы. Первое: `StreamTopicWelcomeNotificationCode(schoolTimeZone: string)` вместо `(zone: LocalZone)` из брифа; так же устроен `TimeZoneScreenCode(facts.schoolTimeZone)` в профиле. Второе: тип `EnrollStudent` удалён целиком, а не расширен (`CreateStudent = EnrollStudent & { entry }` в брифе). Оба безвредны: других ссылок нет (`git grep`). → manager, строкой в итог.

**Вопрос**

5. ui должен сверить текст без названия потока с голосом платформы: рамка — «образец текста — у ui по голосу платформы», бриф шаг 2 — «ui/voice сверяют». В `work.md` вердикта ui нет, журнал пуст. Тексты в снимках совпадают с образцом брифа: «✅ Ментор принял тебя в поток — можно начинать.», «↩️ Ментор вернул тебя в поток. …». Сверка была? → manager.

## Проверено

- **C-DEBT-76.**
  - Признак `StudentAr\.createRequested\(` и `createEnrolled` вне `work/` не находятся.
  - Одна фабрика `StudentAr.create` (`student.ar.ts:274-298`).
  - Вид входа — вопрос потока `entry()`, на нём стоят и `streamOpen` (`student.rules.ts:40`), и UC (`enroll-student.uc.ts:158-178`).
  - Недостижимая ветка `closed` оформлена по ERR-01, с `biome-ignore` и причиной.
  - Наборы статусов `isEnrolling ∪ isRunning = isInProgress` сверены по коду.
  - `student.rules.test.ts` и `enroll-student.uc.test.ts` не правились и зелёные — характеризация держит. Два describe в `student.ar.test.ts` перенесены, не скопированы; добавлен тест события `enrolled`.
- **C-DEBT-77.**
  - Общая часть — класс `StreamEntryNotice` по образцу `StreamStudentCard`, типы в `.types.ts`.
  - Признак `StudyHubScreenDef\.at\(\{ streamId \}\)` в Месте не находится.
  - Отказ `getStream` больше не отменяет уведомление: тест класса и тесты обоих кодов.
  - В Def `streamTitle` стал необязательным, описания и JSDoc обновлены, добавлены примеры `noTitle`.
  - Представления дают текст без названия; существующие снимки не изменились, добавлены ровно два `noTitle`.
  - `docs/state` перегенерирован: страницы двух уведомлений и индекс.
- **C-DEBT-68.**
  - Геттеров `topicHandle`/`topicRemoveAt` нет нигде.
  - ER и Job читают `topicPlace()?.topic`; день удаления — `StreamAr.topicRemovalDay(day: SchoolDay)`; `isTopicDue` и `topicPlace` читают state сами (DOM-04).
  - Характеризация `read-stream.uc.test.ts` («день удаления») цела.
- **C-DEBT-67.**
  - В выходе `getStream` одно поле старта — `startDate` (`platform/domain/src/stream/stream/uc/get-stream.uc.ts:24-`); `startDay`/`startTime` из выхода удалены, других читателей нет (`git grep`).
  - Приветствие считает день и время в зоне школы (D-90, `docs/decisions.md:127`).
  - Зона та же, что прежде брал бэкенд: оба берут `school.timeZone` (`runners/assembly/src/open-school-app.ts:187`, `runners/bot/src/ui/open-school-bot.ts:96`).
  - Вычисление эквивалентно: `SchoolDay.dayOf` — срез `LocalZone.formatInput`; `formatTime` тот же.
  - Тест приветствия ловит границу суток (20:00 UTC → 01.10, 01:00 UTC+5) и заменяет удалённый `read-stream.uc.test.ts:101-115`.
  - Данные Def приветствия и его снимки не изменились.
  - «Решено без человека» (1) и (2): признак `...StreamView.entries` остаётся, но запись снята по сути критерия — трёх полей об одном факте больше нет. Принимаю.
- **Связи.** `@o-scl/kernel` в `frontend/streams/logic` — та же связь, что у `mentoring/profile/tasks` logic. Новых связей модулей нет. Формат `StudentState`/`StreamState` не тронут.
- **Документы.** Записи 67, 68, 76, 77 удалены, ссылок на них вне `work/` нет. JSDoc `GetStreamUcDef`, `GetStreamUc`, `StudentAr.create`, `StreamAr.entry/topicRemovalDay` актуальны (исключение — находка 1).
- **Прогон.** 8 затронутых файлов тестов — 315 pass. Гейт работы не повторял.

**reviewer:** замечание — устаревший JSDoc `StartTime` в `platform/ui/src/streams/shared/stream-topic-data.ts:14-15` (называет источником `getStream`) поправить в этой фазе; заметки 2–4 и вопрос 5 — на решение → developer (1, 3), tech-lead (2), manager (4, 5)
