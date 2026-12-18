# Тексты вкладов под проверкой (2026-12-18)

Малая работа: вид — проверки и тесты (технический поток, т16 и т17 одной работой — один предмет: тексты вкладов дел). Заведено координатором 2026-12-18 по ночному разрешению Нурболата (строка «Разрешение» в [work/index.md](../../index.md)). Процесс — лист «Работы» основы (`node_modules/dmg-core/docs/product/works.md`), малая работа — один файл: рамка, бриф, задачи, журнал, итог.

## Рамка

- **Откуда:** кандидаты т14 (`work/archive/2026-12-18-task-card-texts/work.md`, «Итог») и случай «Паузы» Ф2.
- **Что сделать:**
  1. **т16 — зона D-OS-22** (`docs/guides/architecture/rules.md`, строка D-OS-22): проверка не смотрит тесты `frontend/<m>/logic` — литералы текстов Def могут вернуться в тесты вкладов `*.pcode.test.ts` незамеченными. Расширить зону, со своим тестом сканера; красный на образце до правки.
  2. **т17 — строки, которые собирает код вклада** (`noticeLine`, `stalledLine`, `lapseLine`, `askLine`, `endingLine`…): текст в коде, а не в Def — UI-13, UI-44 и голос их не видят (случай «Паузы» Ф2: тексты `studyStalledTask` стали строками данных). Разобрать: что даёт пакет для шаблонов веток в Def (`node_modules/dmg-ui/llms.txt` → лист); есть средство — перенести шаблоны вкладов, кроме `stream.studyStalled` (трек «Пауза»), **без изменения слов** (снимки т14 не меняются ни буквой); нет — заявка `dmg-ui` координатору (кандидат с файл:строка) и пункт долга.
- **Граница:** слова для людей не меняются. Перенос, который требует изменить хоть одну строку снимка, — не делать, кандидат координатору. Код вклада `stream.studyStalled` и его тесты — не трогать.
- **Параллельно:** трек «Пауза в учёбе» (ветка `study-pause`) правит вклад «Учёба стоит» и экраны паузы.
- **Масштаб:** малая.

## Бриф

Менеджер малой работы — комната в копии `plug-texts-check` (Opus 5.5). Разбор до брифа — по коду main `35bc7d1e6` и ветке `study-pause` (`088ca21e8`).

### т16 — зона D-OS-22 на тестах вкладов и уведомлений

- **Было.** Зона — `ZONE_TEST` (`scripts/snapshot-literal-scanner.ts:15-16`): `runners/bot`, `frontend/<m>/chat/src`, `frontend/app/src`. Тесты `frontend/<m>/logic` не смотрятся; решение D-OS-22 (`docs/decisions.md:447`, пункт «Зона и эхо») исключило их по признаку «тесты домена и `scode` снимок не повторяют».
- **Разведка.** Тот же сканер по всем тестам `frontend/*/logic/src` (зона подменена, `KNOWN` пуст) — 42 литерала: в `*.scode.test.ts` (30) и простых тестах логики (6) — в основном имена и подписи мира (`«Основы JavaScript»`, `«Алексей Ментор»`, `«Кодовое слово»`), но и строки, которые считает код экрана (`frontend/streams/logic/src/view-stream/stream-card.scode.test.ts:99`, `frontend/courses/logic/src/answer-invite/stream-invite.scode.test.ts:234`; ревью, з2) — `scode` вне зоны, разбор — кандидат координатору. В `*.pcode.test.ts` — 6: `frontend/peer-review/logic/src/write-fate-reviews/subject-reviews-task.pcode.test.ts:112,113,139` (строки, которые собирает код вклада) и `frontend/learning/logic/src/resume-study/study-stalled-task.pcode.test.ts:151,155,157` («что будет» и подпись вариантов Def). В `*.ncode.test.ts` — 0. На `study-pause` — те же 3 в `study-stalled-task.pcode.test.ts` (155, 159, 161), в `ncode` — 0.
- **Решение (tech-lead).** Зона — плюс `frontend/<m>/logic/src/**/*.{pcode,ncode}.test.ts`: код вклада и уведомления заполняет тексты Def, а снимки бота показывают их дословно (снимки т14 — карточки и «📋 Новое дело» всех видов дела). `scode` и прочие тесты логики — вне зоны, как было (имена мира). Источник снимков для `logic` — снимки бота (`PACKAGE` даёт `frontend/<m>/logic/`, своих `.snap` там нет).
- **Находки.** `subject-reviews-task.pcode.test.ts` — правка теста: ветка «кому писать» по числу адресатов проверяется смыслом (строки двух веток различны), точный текст — снимки т14 (`open-school-bot-task-cards.test.ts.snap:218,234,345,351`); `endingLine` — подстановка названия потока, итог учёбы держит `fate-ending.test.ts`. `study-stalled-task.pcode.test.ts` — трек «Пауза», не трогаем: храповик `KNOWN_SNAPSHOT_LITERALS` (файл → 3) с записью `T-DEBT-31`; кандидат «Паузе» — убрать три литерала в своей ветке, при слиянии сканер скажет «сократи список».
- **Тест раньше кода.** Случай в `scripts/snapshot-literal-scanner.test.ts` на файлах в памяти: литерал снимка в `expect` теста `frontend/<m>/logic/src/…/*.pcode.test.ts` и `*.ncode.test.ts` — нарушение; в `*.scode.test.ts` той же папки — нет. Красный до правки `ZONE_TEST`.
- **Документы.** Решение D-OS-22 — зона и почему; строка D-OS-22 в `docs/guides/architecture/rules.md:40`; шапка сканера.

### т17 — строки, которые собирает код вклада

- **Средство пакета (dmg-ui 0.46.0) — нет.** Тексты вклада — `Record<string, string | readonly string[]>` (`node_modules/dmg-ui/packages/core/src/manifest/plug-def.types.ts:113`); заполнение — только подстановка `{путь}` строкой или числом, прочее — пусто (`node_modules/dmg-ui/packages/core/src/manifest/def-text.ts:9`, `node_modules/dmg-ui/packages/core/src/manifest/def-text.ts:27`); показ выбрасывает строку списка, пустую после подстановок целиком, а не строку с пустой подстановкой (`node_modules/dmg-ui/packages/core/src/manifest/plug-show.ts:60`). Выбора текста по ветке (значение поля, число) и «строка не показывается, если подстановка пуста» нет; справочник вклада о ветках молчит (`node_modules/dmg-ui/docs/guides/service-module.md`, § 3, § 8). Перенос без изменения слов невозможен: `'📨 Дело «Учёба стоит» у студента с {stalledAt}'` при пустом `stalledAt` даёт хвост строки на экране, а `notice` и `lines` с двумя ветками одним шаблоном не пишутся.
- **Строки в коде** (кроме `stream.studyStalled`):
  - `frontend/streams/logic/src/keep-student/student-idle-task.pcode.ts:98-114` — `stalledLine`, `keepLine` (строка есть при значении), `lapseLine` (`:128-134`, две ветки по `warned`), `noticeLine` (две ветки по `keep`);
  - `frontend/peer-review/logic/src/write-fate-reviews/subject-reviews-task.pcode.ts:23-26,75,80-85` — `askLine` (`ASK`, две ветки по числу адресатов), `noticeLine` (ветка `ask`), `endingLine` (`FateEnding.studentLine`, `frontend/peer-review/logic/src/shared/fate-ending.ts:30`);
  - по ревью (з1): `frontend/peer-review/logic/src/write-mentee-review/mentor-review-task.pcode.ts:81` — `ending` (`FateEnding.mentorTail`, `frontend/peer-review/logic/src/shared/fate-ending.ts:19`, ветки по исходу); `frontend/streams/logic/src/decide-enrollment-request/enrollment-request-task.pcode.ts:115` — `questionnaireLine` (строка есть при анкете); `frontend/questionnaire/logic/src/fill-questionnaire/questionnaire-task.pcode.ts:79` — `about` (ветка по курсу) и `courseLine` (строка есть при курсе).
- **Делаем:** кандидат заявки `dmg-ui` координатору — ветки текста вклада в Def (выбор по полю `data` и строка, которая уходит при пустой подстановке), с файл:строка выше; пункт долга `C-DEBT-119` (118 занят веткой «Паузы»): Место — пять файлов выше, Признак — поля строк в загрузке, Корень — `*.pcode.ts` модулей `streams`, `peer-review`, `questionnaire` (у «Паузы» `lapseLine` в `learning` — вне Корня, расширить Место при её слиянии — координатору). Перенос не делаем.

### Граница и проверка

- Слова для людей не меняются: `git diff --stat main -- '*.snap'` пусто.
- `stream.studyStalled` — код вклада и тест не трогаем.
- Гейт работы до правки (базовая линия) и после; ревью — отдельной комнатой, Opus high, снимок со своим `bun install`.
- Модель: все шаги — в комнате менеджера (Opus): правки малы, механики по образцу на отдельную комнату нет.

## Сдача

- **Статус:** готово. Отступление от брифа — по ревью (з1): `C-DEBT-119` шире двух файлов брифа — пять вкладов (`mentorReviewTask`, `enrollmentRequestTask`, `questionnaireTask` добавлены), Признак — `^\s+((stalled|keep|lapse|notice|ask|ending|questionnaire|course)Line|ending|about):`, Корень — `frontend/{streams,peer-review,questionnaire}/logic/src/**/*.pcode.ts`.
- **Проверки:** `bun test scripts/snapshot-literal-scanner.test.ts` — красный до правки зоны (2 fail), после — 25 pass; `bun test …/subject-reviews-task.pcode.test.ts` — 10 pass; `bun run arch:check` — 0; `bun run docs:check` — 0 (после разбивки ссылок `файл:a,b-c` на одиночные — DOC-04 разбирает только `файл:N`); `bun run tslint` — чисто; гейт — в журнале.
- **Места правки:** признак — тесты в зоне сканера с литералом снимка: `bun run arch:check` (полный обход дерева) — 0 после правок; строки кода вкладов — `grep -nE "^\s+((stalled|keep|lapse|notice|ask|ending|questionnaire|course)Line|ending|about):" frontend/*/logic/src/*/*.pcode.ts` — пять файлов Места и `frontend/learning/logic/src/resume-study/study-stalled-task.pcode.ts` на `study-pause` (оставлен: трек «Пауза», вне Корня).
- **Крайние случаи:** зона — `pcode`, `ncode` в логике в зоне; `scode` и прочие тесты логики — нет (случаи теста сканера); храповик — существующие случаи. Ветка «кому писать» — различие строк; направление ветки — снимок карточек (з4, строка в шапке теста).
- **Лишние тесты:** нет; удалённых и слитых тестов нет.
- **Мутации:** `dmg-core mutate` не запускался — изменённая логика одна: регулярка `ZONE_TEST`, обе её новые альтернативы проверены красным до кода (каждая роняет свой случай); тест вклада — мутация руками `ASK.many : ASK.many` — 1 fail, откат правкой файла.
- **Сомнения:** `scode` под D-OS-22 (з2) — 30 литералов, часть — строки кода экрана; разбор по строке — отдельная работа, кандидат координатору. `noticeLine` в тесте отзывов (м1) проходит мимо D-OS-22 числом дней — оставлен: ветка строки «Нового дела» — тоже `C-DEBT-119`.
- **Хвосты:** DOC-04 не разбирает ссылку `файл:9,27-33` и диапазон в путях пакета `node_modules/…:60-67` — узнал гейтом; в листе «Утверждение — с источником» формы ссылки нет.

## Задачи

- [x] т16: тест сканера — логика модуля, `pcode` и `ncode` в зоне, прочие тесты логики — нет (красный до правки зоны)
- [x] т16: зона `ZONE_TEST`, шапки сканера и теста
- [x] т16: `subject-reviews-task.pcode.test.ts` — ветка «кому писать» без литерала снимка
- [x] т16: храповик `study-stalled-task.pcode.test.ts` → 3, `T-DEBT-31`
- [x] т16: решение D-OS-22, строка в `docs/guides/architecture/rules.md`
- [x] т17: разбор средств `dmg-ui` (бриф, «т17»), `C-DEBT-119`, кандидат заявки — в отчёт координатору
- [ ] гейт работы
- [ ] ревью отдельной комнатой (Opus high)
- [ ] итог

## Журнал

| Дата | Шаг | Формат, комната | Итог |
|---|---|---|---|
| 2026-12-18 | разбор и бриф | менеджер, комната в копии (Opus 5.5) | разведка зоны по всем тестам логики (41 литерал, в `pcode` 6, в `ncode` 0, то же на `study-pause`), средства `dmg-ui` 0.46.0 — ветки текста вклада нет |
| 2026-12-18 | базовая линия гейта | `bun run check` до правки кода | pass, 33 с, 6455 тестов (+5 `gen:e2e`), `arch:check` — 0 |
| 2026-12-18 | т16, т17 — тесты и код | эстафета в комнате менеджера (Opus): правки малы, механики по образцу на отдельную комнату нет | красный: `bun test scripts/snapshot-literal-scanner.test.ts` — 23 pass, 2 fail (`(fail) … код вклада в логике модуля — в зоне, источник — снимки бота`, `(fail) … код уведомления …`); после зоны — 25 pass, `arch:check` — 6 нарушений (ровно разведка); после правки теста отзывов и храповика — 0. Мутация `askLine: … ASK.many : ASK.many` роняет переписанный тест (1 fail), откат правкой файла. Снимки `.snap` — без изменений |
| 2026-12-18 | гейт работы | `bun run check` на `df7778c4d` | красный, 57 с: `docs:check` — DOC-04 ×2 (ссылки `файл:9,27-33` и `node_modules/…:60-67` в брифе); тесты — 6458 pass (+3 к базовой линии), `arch:check` — 0 |
| 2026-12-18 | ревью | проверка, отдельная комната (Opus high), снимок `df7778c4d` со своим `bun install` | блокирующих нет; замечания з1–з3, заметка з4, мелочи м1–м3, вопрос в1 — [reviews/review.md](./reviews/review.md); правки: з1 — `C-DEBT-119` на пять вкладов, з2 — число 42 и довод о `scode` в D-OS-22, з3 — имя теста, з4 — строка в шапке теста, м3 — «Сдача», в1 — ссылки на одиночные строки и в `C-DEBT-119`; м1 — оставлено (в «Сдаче»), м2 — координатору |
