# Ревью 1 — снимок уведомления с кнопками (D-DEBT-45)

**Артефакт:** `git diff 870f15e26 0d0b182cd` (39 файлов). Рабочая копия при проверке = `0d0b182cd`, `git status` чист.
**Против чего:** `work.md` — «Рамка», «Сдача» (прочитана первой); `mutations.md`. Режим — поведение сохраняется (рефакторинг тестового инструмента).
**Слой:** тестовый инструмент канала (рендер снимков) + примеры Def уведомлений `platform/ui` + тесты фронта и бота.

## Что проверено и чем

- **Снимки (п. 4 рамки)** — независимо, скриптом сравнения `.snap` базы и коммита (оценка обоих файлов как модулей, нормализация кавычек): ключей 456 = 456; 354 без изменений; 102 изменены — все уведомления, у всех прежний текст — префикс, хвост — только строки `[…]` и `подпись (https://…)`. Снимков экранов изменённых — 0. Утверждение сдачи держится.
- **Полнота `payload`** — `bun -e` по `OpenSchoolUiSetDef` и по всем `*NotificationDef` из `@o-scl/ui`: Def с `links()` — 28, записей примеров — 101, без `payload` — 0; `payload` у Def без переходов — 0.
- **`payload` против схем событий** — машинно: `ScreenPreview.notification` сверяет `payload` со схемой события (`node_modules/dmg-ui/packages/core/src/runtime/screen-preview.ts:164`), UI-20 — тоже (D-UI-184); снимки зелёные. Сверх машины — **смысл**: сравнил поля `payload` с одноимёнными и производными полями `data` каждого примера (скрипт + выгрузка): исход/направление/`who`+`cause`/`wasWarned`/`days`/`minutesLeft`/`count`/`targetKind`/`subjectOutcome`/время занятия (09:00→10:25 = 85 мин, вернуть до 13:25 = +180) согласованы с `data` и описанием примера; `reviewReceived` — `direction` даёт ту же `relation` по `ReviewRelation.of` (`frontend/…/review-received.ncode.ts:27`); `studentRemoved` `who: mentor` + `cause: inactivity` допустимо доменом (`platform/domain/src/stream/abandonment-recipients.dqs.ts:32`). Расхождения — находка 2.
- **Рендерер** `runners/bot/tests/helpers/telegram-snapshot-renderer.ts` — целиком; сверен с `MessagePreview` и `DialogRenderer` пакета (`node_modules/dmg-ui/packages/chat-ui/src/conversation/message-preview.ts`, `…/dialog/dialog-renderer.ts`). Отступление «`TELEGRAM_ROW` остаётся» обосновано: `MessagePreview` режет только страницы вариантов (`OptionLayout`), ширину ряда — нет; `DialogRenderer.plain` зовёт `MessageRows.of` без ширины.
- **Тесты затронутого** — `telegram-snapshot-renderer.test.ts` целиком; новый тест полноты в `open-school-bot.preview.test.ts`; `project-card.scode.test.ts`; правки двух e2e. Мысленные мутанты: возврат `notification()` к «только тексту» роняет оба новых теста рендерера; потеря ряда действий (`row`) роняет первый; потеря печати кнопок-ссылок — второй. Удалённый тест `:121` — в таблице «Удалённые тесты», покрытие названо и есть.
- **Двери D-UI-184 (п. 3 рамки)** — по каждой двери нашёл тест: `stageCard/prev` (`stage-card.scode.test.ts:89`, `act`), `programProject/prev` (`program-project.scode.test.ts:161`), `programLesson/toProgram` (`program-lesson.scode.test.ts:289`), `reviewHub/next` (`review-hub.scode.test.ts:210`), окна профиля (`profile-windows.test.ts`, `test.each` с `act`), `projectCard/prev` — добавлен. `moduleCard/prev` — находка 1.
- **Правила проекта** (`docs/guides/architecture/rules.md`): D-OS-22 — литерал «🙋 Попроситься обратно» в `expect` двух e2e заменён подписью из Def — по правилу; приём уже есть (`stream-lifecycle.e2e.test.ts:49`). D-OS-7, D-OS-20 — правки не задевают (тексты не в `chat/src`). Прод-код уведомлений и экранов не тронут: в 26 Def и `student-group-data.ts` — только `examples`/`payload`, константы и импорты (перенос `GROUP_EXAMPLE_IDS` выше — без изменения значений).
- **Документы**: D-DEBT-45 удалён; `docs/guides/testing/live-run.md` § 5 обновлён (кнопки уведомления, обязательный `payload`); `git grep D-DEBT-45 -- . ':!work/archive'` — только записи работы и `work/index.md` (правит закрытие).
- **Прогоны (свои, на `0d0b182cd`):** `bun test` рендерер + превью + `project-card` — 528 pass, 0 fail, 456 снимков; `bun test` `streams-group.e2e` + `tasks.e2e` — 18 pass; `bun run docs:gen:check`, `bun run arch:check`, `bun run lint` — код выхода 0. Полный гейт не гонял — в сдаче зелёный (26,8 с, 8/8).
- **Мутации** (`mutations.md`): 3 выживших `wasWarned` в `payload` — шум подтверждаю: превью `load` не зовёт, данные берутся из примера, переход строится по ID.

**Не просмотрено построчно:** `.snap` (проверен скриптом целиком, не глазами); файлы Def уведомлений — по диффу и выгрузке примеров, не целиком.

## Находки

### Важное

1. **`frontend/courses/logic/src/browse-courses/module-card.scode.test.ts:96` → дверь `moduleCard/prev` проверена только на наличие (`actionNames`), её `done` не исполняется ни одним тестом** (`grep -n "action: 'prev'"` в файле — пусто; иных тестов `moduleCard` с `prev` нет). Критерий рамки п. 3 («пример или тест веток») для этой двери не выполнен, а сдача пишет «тесты есть». Сценарий поломки: `prev` ведёт на неверный модуль или курс (код `module-card.scode.ts:39-44`) — все тесты зелёные, превью дверь не пробует (D-UI-181: дверь вне примеров). Правка дешёвая — одна строка `act` по образцу добавленной `projectCard/prev`. Причина: `не применено`. → developer через менеджера.

### Замечания

2. **`payload.note`/`payload.reason` расходится с `data` в 7 примерах**: `groupJoinDeclined` `long`, `markdown`; `groupOutsiderExcluded` `noLink`, `long`, `markdown`; `enrollmentDeclined` `long`, `markdown` — в `payload` обычное слово/причина, в `data` длинное, markdown или иное («Поток закончился в мае.»). Код уведомления копирует их из `payload` в `data` (`frontend/streams/logic/src/review-outsiders/group-outsider-excluded.ncode.ts:25-29`, `frontend/streams/logic/src/decide-enrollment-request/enrollment-declined.ncode.ts:24-27`) — такой пары в жизни не бывает. Снимок поля не читает, поломки нет; но это противоречит доводу самой сдачи («`payload` по смыслу примера, иначе путает читателя Def»), а именно согласованность `payload` с примером спрашивал заказчик. Правка — подставить в `payload` тот же текст, что в `data` (или убрать необязательный `note` там, где его значение не важно). → developer.
3. **Числа сдачи и журнала не сходятся с прогоном**: «у 29 уведомлений … 103 примера», «`payload` всем 103 примерам». Мой прогон (`bun -e` по `OpenSchoolUiSetDef`, проверено и по всем экспортам `@o-scl/ui`): Def с переходами — 28, записей примеров — 101 (литералов `payload` в диффе — 96: 5 из `GROUP_APPLICANT_EXAMPLES` общие для двух Def). Поведения не касается, но число — утверждение с источником. → менеджеру (поправить запись).

### Заметки

4. **Дубли данных примеров**: одинаковый `EXAMPLE_PAYLOAD` в `peer-review/write-reviews/mentor-invited.notification.ts` и `subject-invited.notification.ts` (рядом уже есть общий `peer-review/shared/review-examples.ts` с `STREAM_TITLE`); одни и те же ID-литералы в `learning/my-study/session-reminder…` и `session-timed-out…`; блок `ASK_BACK` (6 строк) — копией в `streams-group.e2e.test.ts:55` и `tasks.e2e.test.ts:30`. Правилом не запрещено (D-OS-20 — только тексты `chat/src`); по «Сначала — как уже сделано» в потоках общий файл ID заведён (`streams/shared/notice-example-ids.ts`), в других модулях — нет. → developer, по желанию.
5. **Скрытое условие теста** `telegram-snapshot-renderer.test.ts` «кнопки — ряды клавиатуры Telegram»: `telegramRows` печатает URL-кнопки Bot API как `[подпись]`, рендерер — как `подпись (адрес)`; тест верен, пока у `sessionReminder` нет `outlinks`, но это не проверяется (проверены только `actions > 1` и `links > 0`). Появится ссылка наружу — тест упадёт с непонятной причиной. Строка `expect(preview.outlinks).toEqual([])` делает условие явным. → developer.

### Кандидаты (не находки)

- **Кандидат в машинную проверку** (платформа, `dmg-ui`): «у примера уведомления с переходами задан `payload`» — сейчас тест полноты проекта (`open-school-bot.preview.test.ts`), UI-20 сверяет `payload` только если он задан. Каждый продукт иначе повторит тест.
- **Кандидат заявки `dmg-ui`**: `TelegramSnapshotRenderer.plain`/`buttons` повторяет `DialogRenderer.plain` пакета, отличаясь шириной ряда и `back`; параметр ширины (и `back`) у `DialogRenderer` снял бы копию печати в проекте. Отступление сдачи это честно называет.
- Сомнения сдачи: (1) поля `payload` по смыслу — выбор верный, «только ID» и невозможен для обязательных полей схемы (`candidateNotice`: без `days`, `wasWarned` схема события не проходит — `v.safeParse`); недочёт — только необязательные `note`/`reason`, находка 2. (2) Бросок при сборке e2e-файла — приемлемо: `actions` уведомления типизированы `Record` (`| undefined`), прецедент подписи из Def — `stream-lifecycle.e2e.test.ts:49`.

## Итог

Критерии рамки 1, 2, 4 выполнены и подтверждены своими прогонами; сдача держится, кроме двери `moduleCard/prev` (п. 3) и чисел. Потерянной защиты нет: удалённый тест заменён, снимки экранов не сдвинулись. Вердикт: принять после правки находки 1; находки 2–3 — в этой фазе, если дёшево.

**reviewer:** замечание — дверь `moduleCard/prev` без теста перехода (п. 3 рамки, сдача пишет «тесты есть»); `payload.note`/`reason` расходится с `data` в 7 примерах; числа 29/103 против 28/101 → developer (1, 2) и менеджеру (3)
