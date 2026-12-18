# Литералы в тестах кода экранов (2026-12-18)

Малая работа: вид — тесты и проверка (технический поток, т25). Заведено координатором 2026-12-18 по ночному разрешению Нурболата (строка «Разрешение» в [work/index.md](../../index.md)). Процесс — лист «Работы» основы (`node_modules/dmg-core/docs/product/works.md`), малая работа — один файл: рамка, бриф, задачи, журнал, итог.

## Рамка

- **Откуда:** кандидат т16 (`work/archive/2026-12-18-plug-texts-check/work.md`, «Итог»): разведка сканером D-OS-22 по тестам `frontend/*/logic` нашла 30 литералов в `*.scode.test.ts` — в основном имена мира, но есть строки кода экрана; `scode` в зону D-OS-22 не вошёл.
- **Что сделать:**
  1. Разобрать 30 литералов: что из них текст для людей, который держит снимок бота (дубль — заменить проверкой смысла, правило «польза на тест»), что — имя мира или данные (оставить).
  2. Решить про зону D-OS-22 для `scode`: войти целиком, войти с исключением имён мира или остаться вне — с доводом в решении D-OS-22 (`docs/decisions.md`) и строке `docs/guides/architecture/rules.md`; вошёл — сканер с тестом, красный до правки.
- **Граница:** только тесты и проверка; код экранов и тексты не меняются. Тесты «Паузы» (`frontend/*/logic` её экранов, ветка `study-pause`) — не трогать, их литералы — храповиком, как T-DEBT-31.
- **Масштаб:** малая.

## Бриф

Менеджер малой работы — комната в копии `scode-literals` (Opus 5.5). Разбор — по коду main `13cefb4cc` и ветке `study-pause` (`0ea0571c3`).

### Разведка

Сканер D-OS-22 с зоной «только `frontend/*/logic/src/**/*.scode.test.ts`» и пустым `KNOWN` (копия сканера в черновике, дерево не меняется) — 30 литералов в 13 файлах из 57, как в т16.

**Чем снимок бота держит текст `scode`.** Снимки примеров строит `ScreenPreview` по `examples.<имя>.data` Def без `load` (`runners/bot/src/ui/open-school-bot.preview.test.ts:146`, `runners/bot/src/ui/open-school-bot.preview.test.ts:660`): код экрана в снимок не попадает. Текст, который ставит код экрана, снимок держит, только если пример берёт его из того же источника, что и код, или тест сверяет загрузку с `examples.<имя>.data` (образец — шапка `frontend/learning/logic/src/my-study/study-hub.scode.test.ts:38`). Совпадение строки снимка с литералом само по себе этого не значит.

| Литералы (файл:строка) | Что это | Держит снимок | Решение |
|---|---|---|---|
| `profile-reviews.scode.test.ts:133,134,140,144,176`; `review-hub.scode.test.ts:141,142`; `program-project.scode.test.ts:77,94`; `step-done.scode.test.ts:124` | имена людей, потоков, проектов — данные мира | — | остаются |
| `questionnaire.scode.test.ts:186,211,212` | текст вопроса, приглашения, «зачем» — содержимое анкеты из мира (`frontend/questionnaire/logic/src/questionnaire-world.test-kit.ts:73`, `frontend/questionnaire/logic/src/questionnaire-world.test-kit.ts:190`) | — | остаются |
| `questionnaire.scode.test.ts:280,281`; `course-card.scode.test.ts:97,151,175` | данные мира в формате кода: `OptionLine` «Подпись: «уточнение»» (`frontend/questionnaire/logic/src/shared/option-line.ts:16`), `CatalogTitle.numbered` (`frontend/courses/logic/src/shared/catalog-title.ts:23`); формат держат их тесты (`option-line.test.ts:13`, `catalog-title.test.ts:27`); `2. Продвинутый` в снимке — часть «2. Продвинутый JavaScript» | нет | остаются |
| `stream-edit.scode.test.ts:339`; `stream-create.scode.test.ts:143` | подпись поля формы — метаданные поля домена (`platform/domain/src/stream/shared/stream-fields.ts:31`); в снимке — кнопка «✏️ Кодовое слово» и строка карточки, не поле формы | нет | остаются |
| `stream-invite.scode.test.ts:234` | причина недоступности «Записаться» — литерал кода экрана (`frontend/courses/logic/src/answer-invite/stream-invite.scode.ts:68`); в снимке «🔒 Набор на поток закрыт.» — строка вида (`frontend/courses/chat/src/answer-invite/stream-invite.view.ts:14`) | нет | остаётся: единственная проверка текста; кандидат |
| `stream-card.scode.test.ts:99,152,466`; `student-card.scode.test.ts:191` | подпись статуса потока — `StreamStatusMarks.label` (`frontend/app/src/stream-status.ts:44`); пример пишет литерал сам (`platform/ui/src/streams/view-stream/stream-card.screen.ts:62`), своего теста у таблицы нет | нет: снимок держит литерал примера, а не код | остаются: единственная связь текста кода с примером; кандидат |
| `study-hub.scode.test.ts:744,745` | подпись ушедшего — `StudyRecordMarks` (`frontend/learning/logic/src/my-study/study-record-marks.ts:39`); текст держит его тест (`study-record-marks.test.ts:64`), снимок хаба «Перестал учиться» не показывает; на `study-pause` файл переехал в `shared/` | нет | остаются (трек «Пауза»); кандидат |
| `stream-next.scode.test.ts:127,147,161` | «Пока не решил» — `STREAM_NEXT_TEXTS.preference.undecided` (`frontend/streams/logic/src/choose-next/stream-next.scode.ts:153`); примеры берут ту же строку (`platform/ui/src/streams/choose-next/stream-next.screen.ts:95`) | да | **убрать:** `STREAM_NEXT_TEXTS.preference.undecided`, как соседние `*_NOTE` (`stream-next.scode.test.ts:33`) и тест выбора (`stream-next.scode.test.ts:174`) |

Итог: имена мира и данные — 20; строки кода экрана — 10, из них снимок держит 3.

### Решение о зоне (tech-lead)

**`scode` остаётся вне зоны D-OS-22.** Довод:
- **цена ложных срабатываний** — 20 из 30 (две трети) — имена и данные мира: они общие у мира тестов и примеров и потому находятся в снимках; войти целиком — храповик на 20 литералов, которые никто не уберёт, и ложное срабатывание на каждом новом тесте экрана с именем курса или человека; «войти без имён мира» сканер не отличит — у литерала нет признака, имя это или текст;
- **польза мала и не та** — снимок строится из примеров, а не из кода экрана: литерал в `scode` часто единственная проверка, что код ставит тот же текст, что пример (4 из 10 строк кода — подпись статуса потока); сканер требовал бы убрать именно её. Держит снимок текст кода, только если источник общий, — это 3 из 30, и их убирает эта работа;
- **что вместо** — правило «текст кода экрана — константой, общей с примером» (как `STREAM_NEXT_TEXTS`), тогда тест ссылается на неё; это правка кода — кандидат, не проверка.

Зона не меняется: случай «логика экрана — вне зоны» уже есть (`scripts/snapshot-literal-scanner.test.ts:120`), сканер и его тест не правятся. Документы: решение D-OS-22 (`docs/decisions.md`, пункт о `scode` — решение и довод), строка D-OS-22 (`docs/guides/architecture/rules.md:40`) — «`*.scode.test.ts` — вне зоны», шапка `ZONE_TEST` (`scripts/snapshot-literal-scanner.ts:14`).

### Правка теста и проверка

- `stream-next.scode.test.ts:127,147,161` → константа `UNDECIDED = STREAM_NEXT_TEXTS.preference.undecided` рядом с `*_NOTE`. Новых тестов нет — красного запуска нет; доказательство — **мутация кода экрана** до и после правки теста: `stream-next.scode.ts:153` — выбор `preference.wants_next` вместо `[preference]` роняет все три теста; откат правкой файла.
- Убыль ожиданий: ни одного — литерал заменён ссылкой на тот же текст; точное слово держит снимок «Что дальше?» («Твой выбор: «Пока не решил».» — `runners/bot/src/ui/__snapshots__/open-school-bot.preview.test.ts.snap:1186`, примеры `streamNext advanced`, `notAdvanced`, `unfinished`).
- `git diff --stat main -- '*.snap'` пусто; тесты «Паузы» не трогаем.
- Гейт до правки (базовая линия) и после; ревью — отдельной комнатой, Opus high, снимок со своим `bun install`.
- Модель: все шаги — в комнате менеджера (Opus): правка — три строки, отдельной комнаты по образцу не нужно.

### «Пауза» (`study-pause`, `0ea0571c3`) — литералы `scode`, не трогаем

Зона не расширяется — храповик не нужен. Список: `frontend/learning/logic/src/take-pause/pause-term.scode.test.ts` — 151 «Остаток — 9 дн.», 204 и 290 «Ещё две недели», 310 «Как было — по 30 дек.»; `frontend/learning/logic/src/shared/study-hub.scode.test.ts` — 824, 825 (переезд `my-study/study-hub.scode.test.ts:744,745`).

## Задачи

- [x] мутация до правки: `stream-next.scode.ts:153` роняет литеральные тесты
- [x] `stream-next.scode.test.ts` — три литерала → `UNDECIDED`; та же мутация роняет те же тесты
- [x] решение D-OS-22, строка правил, шапка сканера
- [ ] гейт работы
- [ ] ревью отдельной комнатой (Opus high), сверка правок
- [ ] итог

## Журнал

| Дата | Шаг | Формат, комната | Итог |
|---|---|---|---|
| 2026-12-18 | разбор и бриф | менеджер, комната в копии (Opus 5.5) | разведка сканером по `scode` — 30 литералов (main), 34 (`study-pause`); снимок бота строится из примеров — держит 3 |
| 2026-12-18 | базовая линия гейта | `bun run check` до правки | pass, 33 с, 6458 тестов, `arch:check` — 0 |
| 2026-12-18 | правка теста и документы | эстафета в комнате менеджера (Opus): правка — три строки | мутация `stream-next.scode.ts:153` (`preference[preference]` → `preference.wants_next`) до правки теста — 7 fail, среди них три теста с литералом; после — те же 7 fail, без мутации — 25 pass; откат правкой файла. Обратная сторона: слово в `STREAM_NEXT_TEXTS.preference.undecided` (`platform/ui/src/streams/choose-next/stream-next-data.ts:25`) изменено — снимки `streamNext advanced`, `notAdvanced`, `unfinished`, `lastModule`, `streamNextChosen undecided` — 5 fail, тест `scode` — 25 pass (слово держит снимок); откат правкой файла |
